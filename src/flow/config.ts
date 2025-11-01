import {config as fclConfig} from "@onflow/fcl";

export type FlowNetwork = "testnet" | "mainnet";

interface FlowEndpoints {
  accessNode: string;
  walletDiscovery: string;
  appTitle?: string;
  appIcon?: string;
}

const DEFAULT_APP_TITLE = "Chainverse Forte";

const NETWORK_CONFIG: Record<FlowNetwork, FlowEndpoints> = {
  testnet: {
    accessNode: "https://rest-testnet.onflow.org",
    walletDiscovery: "https://fcl-discovery.onflow.org/testnet/authn",
  },
  mainnet: {
    accessNode: "https://rest-mainnet.onflow.org",
    walletDiscovery: "https://fcl-discovery.onflow.org/api/authn",
  },
};

let configuredNetwork: FlowNetwork | null = null;

export const getDesiredNetwork = (): FlowNetwork => {
  const envNetwork = (import.meta.env.VITE_FLOW_NETWORK as FlowNetwork | undefined) ?? "testnet";
  return envNetwork === "mainnet" ? "mainnet" : "testnet";
};

export const initFlowConfig = (override?: FlowNetwork) => {
  const network = override ?? getDesiredNetwork();
  if (configuredNetwork === network) return;

  const settings = NETWORK_CONFIG[network];
  if (!settings) throw new Error(`Unsupported Flow network: ${network}`);

  const accessNode = import.meta.env.VITE_FLOW_ACCESS_NODE || settings.accessNode;
  const walletDiscovery = import.meta.env.VITE_FLOW_WALLET_DISCOVERY || settings.walletDiscovery;
  const appTitle = import.meta.env.VITE_FLOW_APP_TITLE || settings.appTitle || DEFAULT_APP_TITLE;
  const appIcon = import.meta.env.VITE_FLOW_APP_ICON || settings.appIcon;

  fclConfig()
    .put("flow.network", network)
    .put("accessNode.api", accessNode)
    .put("discovery.wallet", walletDiscovery)
    .put("app.detail.title", appTitle);

  if (appIcon) {
    fclConfig().put("app.detail.icon", appIcon);
  }

  configuredNetwork = network;
};
