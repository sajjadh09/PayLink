import "./buffer-polyfill";
import { Program, type Idl, type Provider } from "@coral-xyz/anchor";
import type { Connection } from "@solana/web3.js";
import paylinkIdl from "../idl/paylink.json";
import { getChainConfig } from "../config";

const programId = getChainConfig().programId;

export function createPaylinkProgram(connection: Connection): Program<Idl> {
  const provider: Provider = { connection };
  return new Program(paylinkIdl as Idl, programId, provider);
}
