import * as fcl from '@onflow/fcl';
import * as t from '@onflow/types';
import { httpTransport } from '@onflow/transport-http';
import { ec as EC } from 'elliptic';
import { sha3_256 } from '@noble/hashes/sha3';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const ec = new EC('p256');

type FlowNetwork = 'testnet' | 'mainnet';

export type ServiceAccountConfig = {
  address: string;
  keyId: number;
  privateKey: string;
};

type ArgsBuilder = (arg: typeof fcl.arg, types: typeof t) => unknown[];

type FlowTxResult = {
  status: number;
  statusString: string;
  events: Array<{ type: string; data: unknown }>;
};

let configured = false;
let cachedNetwork: FlowNetwork = 'testnet';
let configuredAccessNode = '';
const cadenceCache = new Map<string, string>();

function resolveCadenceBaseDirs(): string[] {
  const candidates = new Set<string>();
  candidates.add(join(__dirname, '..', '..', 'cadence'));
  candidates.add(join(__dirname, '..', 'cadence'));
  candidates.add(join(process.cwd(), 'cadence'));
  if (process.env.LAMBDA_TASK_ROOT) {
    candidates.add(join(process.env.LAMBDA_TASK_ROOT, 'cadence'));
  }
  return Array.from(candidates);
}

function resolveCadencePath(relativePath: string): string {
  for (const base of resolveCadenceBaseDirs()) {
    const target = join(base, relativePath);
    if (existsSync(target)) {
      return target;
    }
  }
  throw new Error(`Cadence file not found: ${relativePath}`);
}

function resolveNetworkFromAccessNode(accessNode: string | undefined): FlowNetwork {
  if (!accessNode) {
    return 'testnet';
  }
  const normalized = accessNode.toLowerCase();
  if (normalized.includes('mainnet')) {
    return 'mainnet';
  }
  return 'testnet';
}

export function ensureFlowConfigured(): { accessNode: string; network: FlowNetwork } {
  if (configured) {
    return {
      accessNode: configuredAccessNode,
      network: cachedNetwork,
    };
  }

  const accessNode = process.env.FLOW_ACCESS_NODE || 'https://rest-testnet.onflow.org';
  cachedNetwork = resolveNetworkFromAccessNode(accessNode);
  configuredAccessNode = accessNode;

  fcl.config()
    .put('accessNode.api', accessNode)
    .put('flow.network', cachedNetwork)
    .put('sdk.transport', httpTransport);

  configured = true;
  return { accessNode, network: cachedNetwork };
}

export function getFlowNetwork(): FlowNetwork {
  if (!configured) {
    ensureFlowConfigured();
  }
  return cachedNetwork;
}

export function ensureServiceAccountConfig(): ServiceAccountConfig {
  const addressRaw = process.env.FLOW_SERVICE_ACCOUNT_ADDRESS || '';
  const keyIdRaw = process.env.FLOW_SERVICE_ACCOUNT_KEY_ID;
  const privateKeyRaw = process.env.FLOW_SERVICE_ACCOUNT_PRIVATE_KEY || '';

  if (!addressRaw || !keyIdRaw || !privateKeyRaw) {
    throw new Error('Flow service account environment variables are not set');
  }

  const address = addressRaw.startsWith('0x') ? addressRaw.slice(2) : addressRaw;
  const keyId = Number(keyIdRaw);
  const privateKey = privateKeyRaw.startsWith('0x') ? privateKeyRaw.slice(2) : privateKeyRaw;

  if (Number.isNaN(keyId)) {
    throw new Error('FLOW_SERVICE_ACCOUNT_KEY_ID must be a number');
  }

  return { address: address.toLowerCase(), keyId, privateKey };
}

function hashMessage(message: string): Uint8Array {
  const messageBytes = Buffer.from(message, 'hex');
  const hash = sha3_256.create();
  hash.update(messageBytes);
  return hash.digest();
}

function signWithKey(privateKey: string, message: string): string {
  const key = ec.keyFromPrivate(Buffer.from(privateKey, 'hex'));
  const digest = hashMessage(message);
  const signature = key.sign(Buffer.from(digest), { canonical: true });
  const n = 32;
  const r = signature.r.toArrayLike(Buffer, 'be', n);
  const s = signature.s.toArrayLike(Buffer, 'be', n);
  return Buffer.concat([r, s]).toString('hex');
}

export function makeServiceAuthorizer(config?: ServiceAccountConfig) {
  const details = config || ensureServiceAccountConfig();
  const address = details.address.startsWith('0x') ? details.address : `0x${details.address}`;

  return async (account: any = {}) => {
    return {
      ...account,
      addr: address,
      keyId: details.keyId,
      signingFunction: async (signable: any) => {
        const signature = signWithKey(details.privateKey, signable.message);
        return {
          addr: address,
          keyId: details.keyId,
          signature,
        };
      },
    };
  };
}

export async function executeScript<T = unknown>(cadence: string, argsBuilder?: ArgsBuilder): Promise<T> {
  ensureFlowConfigured();
  const response = await fcl.query({
    cadence,
    args: argsBuilder ? (arg: any, types: any) => argsBuilder(arg, types) : undefined,
  });
  return response as T;
}

export async function submitTransaction(params: {
  cadence: string;
  argsBuilder?: ArgsBuilder;
  limit?: number;
  proposer?: any;
  payer?: any;
  authorizations?: any[];
}): Promise<FlowTxResult> {
  ensureFlowConfigured();
  const serviceAuthorizer = makeServiceAuthorizer();
  const proposer = params.proposer || serviceAuthorizer;
  const payer = params.payer || serviceAuthorizer;
  const authorizations = params.authorizations || [serviceAuthorizer];

  const response = await fcl.mutate({
    cadence: params.cadence,
    args: params.argsBuilder ? (arg: any, types: any) => params.argsBuilder!(arg, types) : undefined,
    proposer,
    payer,
    authorizations,
    limit: params.limit ?? 200,
  });

  const txResult = await fcl.tx(response).onceSealed();
  return {
    status: txResult.status,
    statusString: txResult.statusString,
    events: txResult.events,
  };
}

export function clearCadenceCache(relativePath?: string): void {
  if (!relativePath) {
    cadenceCache.clear();
    return;
  }
  for (const base of resolveCadenceBaseDirs()) {
    const targetPath = join(base, relativePath);
    cadenceCache.delete(targetPath);
  }
}

export function readCadence(relativePath: string): string {
  const targetPath = resolveCadencePath(relativePath);
  if (cadenceCache.has(targetPath)) {
    return cadenceCache.get(targetPath) as string;
  }
  const contents = readFileSync(targetPath, 'utf8');
  cadenceCache.set(targetPath, contents);
  return contents;
}

export function applyCadenceAddressMap(cadence: string, mapping: Record<string, string | undefined | null>): string {
  const escapeRegExp = (input: string) => input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Object.entries(mapping).reduce((acc, [placeholder, value]) => {
    if (!value) {
      return acc;
    }
    const resolved = ensure0xAddress(value);
    const escaped = escapeRegExp(placeholder);
    const addressPattern = new RegExp(`0x${escaped}`, 'gi');
    const templatePattern = new RegExp(`\{\{${escaped}\}\}`, 'g');
    return acc.replace(addressPattern, resolved).replace(templatePattern, resolved);
  }, cadence);
}

export function encodeJsonMetadata(input: Record<string, string | number | null | boolean>): string {
  return JSON.stringify(input, (_key, value) => {
    if (value === null || value === undefined) {
      return '';
    }
    return value;
  });
}

export function ensure0xAddress(address: string): string {
  if (!address) {
    throw new Error('Flow address is required');
  }
  const trimmed = address.trim();
  const hex = trimmed.startsWith('0x') ? trimmed.slice(2) : trimmed;
  return `0x${hex.toLowerCase()}`;
}

export function getBadgeContractAddress(): string {
  const raw = process.env.FLOW_BADGE_CONTRACT_ADDRESS || process.env.FLOW_SERVICE_ACCOUNT_ADDRESS || '';
  if (!raw) {
    throw new Error('FLOW_BADGE_CONTRACT_ADDRESS env var required');
  }
  return ensure0xAddress(raw);
}

export function readBadgeCadence(relativePath: string): string {
  const badgeAddress = getBadgeContractAddress();
  return applyCadenceAddressMap(readCadence(relativePath), {
    CHAINVERSEADMIN: badgeAddress,
  });
}
