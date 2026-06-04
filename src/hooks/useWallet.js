import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const shortenAddress = (address) =>
  address ? `${address.slice(0, 6)}…${address.slice(-4)}` : '';

// EIP-1193 / MetaMask RPC error codes we branch on.
// https://eips.ethereum.org/EIPS/eip-1193#provider-errors
const ERR = Object.freeze({
  USER_REJECTED: 4001,
  ALREADY_PROCESSING: -32002,
});

// A single promise governs the whole SDK lifecycle: import → construct → init.
// Partial-init states are impossible — any failure clears the promise so the
// next attempt starts from scratch. `terminate()` clears it too.
let sdkPromise = null;

const acquireSDK = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('MetaMask SDK requires a browser.'));
  }
  if (sdkPromise) return sdkPromise;

  sdkPromise = (async () => {
    const { MetaMaskSDK } = await import('@metamask/sdk');
    const sdk = new MetaMaskSDK({
      dappMetadata: {
        name: 'GoldenProp',
        url: window.location.origin,
      },
      checkInstallationImmediately: false,
      logging: { developerMode: false },
    });
    await sdk.init();
    return sdk;
  })().catch((err) => {
    sdkPromise = null;
    throw err;
  });

  return sdkPromise;
};

const releaseSDK = async () => {
  if (!sdkPromise) return;
  const pending = sdkPromise;
  sdkPromise = null;
  try {
    const sdk = await pending;
    if (typeof sdk.terminate === 'function') {
      await sdk.terminate();
    }
  } catch (err) {
    // SDK already failed; nothing to terminate.
    console.warn('[useWallet] terminate failed:', err?.message || err);
  }
};

const getCurrentAccount = async (provider) => {
  const accounts = await provider.request({ method: 'eth_accounts' });
  return Array.isArray(accounts) && accounts.length > 0 ? accounts[0] : null;
};

const getCurrentChain = async (provider) => {
  try {
    return await provider.request({ method: 'eth_chainId' });
  } catch {
    return null;
  }
};

const mapConnectError = (err) => {
  if (!err) return 'Failed to connect wallet.';
  if (err.code === ERR.USER_REJECTED) return 'Connection request was rejected.';
  if (err.code === ERR.ALREADY_PROCESSING) {
    return 'A connection request is already pending. Please open MetaMask.';
  }
  return err.message || 'Failed to connect wallet.';
};

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const providerRef = useRef(null);
  const listenersRef = useRef(null);

  const teardownListeners = useCallback(() => {
    const listeners = listenersRef.current;
    if (!listeners) return;
    const { provider, handlers } = listeners;
    try {
      if (provider.removeListener) {
        for (const [event, handler] of Object.entries(handlers)) {
          provider.removeListener(event, handler);
        }
      }
    } catch (err) {
      console.warn('[useWallet] removeListener failed:', err?.message || err);
    }
    listenersRef.current = null;
  }, []);

  const setupListeners = useCallback(
    (provider) => {
      if (listenersRef.current?.provider === provider) return;
      teardownListeners();

      const handlers = {
        accountsChanged: (accounts) => {
          if (!accounts || accounts.length === 0) {
            setAddress(null);
            setChainId(null);
          } else {
            setAddress(accounts[0]);
          }
        },
        chainChanged: (id) => setChainId(id),
        disconnect: () => {
          setAddress(null);
          setChainId(null);
        },
      };

      try {
        for (const [event, handler] of Object.entries(handlers)) {
          provider.on(event, handler);
        }
        listenersRef.current = { provider, handlers };
      } catch (err) {
        console.warn('[useWallet] event subscribe failed:', err?.message || err);
      }
    },
    [teardownListeners]
  );

  // Restore an existing connection on mount — silent, never prompts.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const sdk = await acquireSDK();
        if (cancelled) return;
        const provider = sdk.getProvider();
        if (!provider) return;
        providerRef.current = provider;
        setupListeners(provider);

        const existing = await getCurrentAccount(provider);
        if (cancelled) return;
        if (existing) {
          setAddress(existing);
          const chain = await getCurrentChain(provider);
          if (!cancelled && chain) setChainId(chain);
        }
      } catch (err) {
        // Soft failure: SDK couldn't init silently. We don't surface this as a
        // visible error — the user hasn't tried to connect yet.
        console.warn('[useWallet] silent init failed:', err?.message || err);
      }
    })();

    return () => {
      cancelled = true;
      teardownListeners();
    };
  }, [setupListeners, teardownListeners]);

  const connect = useCallback(async () => {
    setError(null);
    setIsConnecting(true);
    try {
      const sdk = await acquireSDK();
      const provider = sdk.getProvider();
      if (!provider) throw new Error('MetaMask provider not available.');
      providerRef.current = provider;
      setupListeners(provider);

      const accounts = await provider.request({
        method: 'eth_requestAccounts',
        params: [],
      });
      if (!accounts || accounts.length === 0) {
        setError('No accounts available in your wallet.');
        return;
      }
      setAddress(accounts[0]);
      const chain = await getCurrentChain(provider);
      if (chain) setChainId(chain);
    } catch (err) {
      setError(mapConnectError(err));
    } finally {
      setIsConnecting(false);
    }
  }, [setupListeners]);

  const disconnect = useCallback(async () => {
    teardownListeners();
    providerRef.current = null;
    setAddress(null);
    setChainId(null);
    setError(null);
    await releaseSDK();
  }, [teardownListeners]);

  const value = useMemo(
    () => ({
      address,
      chainId,
      isConnected: Boolean(address),
      isConnecting,
      error,
      connect,
      disconnect,
      shortAddress: shortenAddress(address),
    }),
    [address, chainId, isConnecting, error, connect, disconnect]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used within a <WalletProvider>.');
  }
  return ctx;
}

export { shortenAddress, ERR as WALLET_ERR };
export default useWallet;
