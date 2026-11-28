//! PayLink: invoice links paid in USDC on Solana devnet.
//!
//! Spec: PRD section 8. Built and deployed in Solana Playground
//! (anchor-lang and anchor-spl 0.29.0).

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

// Playground replaces this with your program ID when you build.
declare_id!("11111111111111111111111111111111");

/// Devnet USDC mint, from Circle's developer docs. The only accepted mint.
pub const USDC_MINT: Pubkey =
    anchor_lang::solana_program::pubkey!("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

pub const MAX_NAME_LEN: usize = 32; // bytes (UTF-8)
pub const MAX_DESCRIPTION_LEN: usize = 80; // bytes (UTF-8)

/// Invoice codes use this alphabet only (no 0, 1, I, L, O).
pub const CODE_ALPHABET: &[u8] = b"23456789ABCDEFGHJKMNPQRSTUVWXYZ";

pub const PROFILE_SEED: &[u8] = b"profile";
pub const INVOICE_SEED: &[u8] = b"invoice";

#[program]
pub mod paylink {
    use super::*;

    /// Creates the freelancer's profile. Fails if it already exists (init).
    pub fn initialize_profile(ctx: Context<InitializeProfile>, name: String) -> Result<()> {
        require!(name.len() <= MAX_NAME_LEN, PaylinkError::NameTooLong);

        let profile = &mut ctx.accounts.profile;
        profile.authority = ctx.accounts.authority.key();
        profile.name = name;
        profile.completed_count = 0;
        profile.total_received = 0;
        profile.created_at = Clock::get()?.unix_timestamp;
        profile.bump = ctx.bumps.profile;
        Ok(())
    }

    /// Records a new Pending invoice. The USDC amount is final from here on.
    pub fn create_invoice(
        ctx: Context<CreateInvoice>,
        code: [u8; 8],
        amount: u64,
        local_amount: u64,
        local_currency: [u8; 3],
        description: String,
        expires_at: i64,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(amount > 0, PaylinkError::InvalidAmount);
        require!(expires_at > now, PaylinkError::InvalidExpiry);
        require!(
            description.len() <= MAX_DESCRIPTION_LEN,
            PaylinkError::DescriptionTooLong
        );
        require!(is_valid_code(&code), PaylinkError::InvalidCode);

        let invoice = &mut ctx.accounts.invoice;
        invoice.freelancer = ctx.accounts.freelancer.key();
        invoice.code = code;
        invoice.mint = ctx.accounts.mint.key();
        invoice.amount = amount;
        invoice.local_amount = local_amount;
        invoice.local_currency = local_currency;
        invoice.description = description;
        invoice.status = InvoiceStatus::Pending;
        invoice.created_at = now;
        invoice.expires_at = expires_at;
        invoice.paid_at = 0;
        invoice.payer = Pubkey::default();
        invoice.bump = ctx.bumps.invoice;
        Ok(())
    }

    /// The freelancer cancels one of their Pending invoices.
    pub fn cancel_invoice(ctx: Context<CancelInvoice>) -> Result<()> {
        let invoice = &mut ctx.accounts.invoice;
        require!(
            invoice.status == InvoiceStatus::Pending,
            PaylinkError::InvoiceNotPending
        );
        invoice.status = InvoiceStatus::Cancelled;
        Ok(())
    }

    /// Payer sends exactly `invoice.amount` USDC to the freelancer.
    /// Invoice and profile are updated in the same transaction.
    pub fn pay_invoice(ctx: Context<PayInvoice>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let invoice = &ctx.accounts.invoice;
        require!(
            invoice.status == InvoiceStatus::Pending,
            PaylinkError::InvoiceNotPending
        );
        require!(now <= invoice.expires_at, PaylinkError::InvoiceExpired);
        require!(
            ctx.accounts.payer.key() != invoice.freelancer,
            PaylinkError::SelfPayment
        );
        let amount = invoice.amount;

        // transfer_checked also verifies the mint and its decimals.
        let cpi_accounts = TransferChecked {
            from: ctx.accounts.payer_token_account.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.freelancer_token_account.to_account_info(),
            authority: ctx.accounts.payer.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
        token::transfer_checked(cpi_ctx, amount, ctx.accounts.mint.decimals)?;

        let invoice = &mut ctx.accounts.invoice;
        invoice.status = InvoiceStatus::Paid;
        invoice.paid_at = now;
        invoice.payer = ctx.accounts.payer.key();

        let profile = &mut ctx.accounts.freelancer_profile;
        profile.completed_count = profile
            .completed_count
            .checked_add(1)
            .ok_or(PaylinkError::MathOverflow)?;
        profile.total_received = profile
            .total_received
            .checked_add(amount)
            .ok_or(PaylinkError::MathOverflow)?;

        emit!(InvoicePaid {
            invoice: invoice.key(),
            freelancer: invoice.freelancer,
            payer: invoice.payer,
            amount,
            paid_at: now,
        });
        Ok(())
    }
}

fn is_valid_code(code: &[u8; 8]) -> bool {
    code.iter().all(|c| CODE_ALPHABET.contains(c))
}

// ---------- Accounts (instruction contexts) ----------

#[derive(Accounts)]
pub struct InitializeProfile<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + FreelancerProfile::INIT_SPACE,
        seeds = [PROFILE_SEED, authority.key().as_ref()],
        bump
    )]
    pub profile: Account<'info, FreelancerProfile>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(code: [u8; 8])]
pub struct CreateInvoice<'info> {
    #[account(mut)]
    pub freelancer: Signer<'info>,

    // Seeds prove this profile belongs to the signer.
    #[account(seeds = [PROFILE_SEED, freelancer.key().as_ref()], bump = profile.bump)]
    pub profile: Account<'info, FreelancerProfile>,

    // init fails if this code is already used (duplicate code).
    #[account(
        init,
        payer = freelancer,
        space = 8 + Invoice::INIT_SPACE,
        seeds = [INVOICE_SEED, code.as_ref()],
        bump
    )]
    pub invoice: Account<'info, Invoice>,

    #[account(address = USDC_MINT @ PaylinkError::InvalidMint)]
    pub mint: Account<'info, Mint>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CancelInvoice<'info> {
    pub freelancer: Signer<'info>,

    #[account(
        mut,
        seeds = [INVOICE_SEED, invoice.code.as_ref()],
        bump = invoice.bump,
        constraint = invoice.freelancer == freelancer.key() @ PaylinkError::Unauthorized
    )]
    pub invoice: Account<'info, Invoice>,
}

#[derive(Accounts)]
pub struct PayInvoice<'info> {
    pub payer: Signer<'info>,

    #[account(mut, seeds = [INVOICE_SEED, invoice.code.as_ref()], bump = invoice.bump)]
    pub invoice: Account<'info, Invoice>,

    #[account(
        mut,
        seeds = [PROFILE_SEED, invoice.freelancer.as_ref()],
        bump = freelancer_profile.bump
    )]
    pub freelancer_profile: Account<'info, FreelancerProfile>,

    #[account(address = invoice.mint @ PaylinkError::InvalidMint)]
    pub mint: Account<'info, Mint>,

    #[account(
        mut,
        constraint = payer_token_account.owner == payer.key() @ PaylinkError::InvalidTokenAccount,
        constraint = payer_token_account.mint == invoice.mint @ PaylinkError::InvalidTokenAccount
    )]
    pub payer_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = freelancer_token_account.owner == invoice.freelancer @ PaylinkError::InvalidTokenAccount,
        constraint = freelancer_token_account.mint == invoice.mint @ PaylinkError::InvalidTokenAccount
    )]
    pub freelancer_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// ---------- State ----------

#[account]
#[derive(InitSpace)]
pub struct FreelancerProfile {
    pub authority: Pubkey,
    #[max_len(32)]
    pub name: String,
    pub completed_count: u64,
    pub total_received: u64,
    pub created_at: i64,
    pub bump: u8,
}

// `freelancer` is the first field, so the app can filter with memcmp at offset 8.
#[account]
#[derive(InitSpace)]
pub struct Invoice {
    pub freelancer: Pubkey,
    pub code: [u8; 8],
    pub mint: Pubkey,
    pub amount: u64,
    pub local_amount: u64,
    pub local_currency: [u8; 3],
    #[max_len(80)]
    pub description: String,
    pub status: InvoiceStatus,
    pub created_at: i64,
    pub expires_at: i64,
    pub paid_at: i64,
    pub payer: Pubkey,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum InvoiceStatus {
    Pending,
    Paid,
    Cancelled,
}

// ---------- Events and errors ----------

#[event]
pub struct InvoicePaid {
    pub invoice: Pubkey,
    pub freelancer: Pubkey,
    pub payer: Pubkey,
    pub amount: u64,
    pub paid_at: i64,
}

#[error_code]
pub enum PaylinkError {
    #[msg("Amount must be greater than zero.")]
    InvalidAmount,
    #[msg("Expiry must be in the future.")]
    InvalidExpiry,
    #[msg("Description is longer than 80 bytes.")]
    DescriptionTooLong,
    #[msg("Name is longer than 32 bytes.")]
    NameTooLong,
    #[msg("Invoice code is not valid.")]
    InvalidCode,
    #[msg("Only devnet USDC is accepted.")]
    InvalidMint,
    #[msg("This invoice is not pending.")]
    InvoiceNotPending,
    #[msg("This invoice has expired.")]
    InvoiceExpired,
    #[msg("A freelancer cannot pay their own invoice.")]
    SelfPayment,
    #[msg("Only the invoice owner can do this.")]
    Unauthorized,
    #[msg("Token account owner or mint is wrong.")]
    InvalidTokenAccount,
    #[msg("Arithmetic overflow.")]
    MathOverflow,
}
