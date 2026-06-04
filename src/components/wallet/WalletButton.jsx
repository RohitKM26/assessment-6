import { useEffect, useRef, useState } from 'react';
import { FaWallet } from 'react-icons/fa';
import { FiCopy, FiCheck, FiLogOut, FiChevronDown } from 'react-icons/fi';
import useWallet from '../../hooks/useWallet';

function WalletButton({ className = 'btn', fullWidth = false, label = 'Connect' }) {
  const {
    address,
    isConnected,
    isConnecting,
    error,
    connect,
    disconnect,
    shortAddress,
  } = useWallet();

  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [menuOpen]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  const widthClass = fullWidth ? 'w-full justify-center' : '';

  if (isConnected) {
    return (
      <div ref={menuRef} className={`relative ${fullWidth ? 'w-full' : 'inline-block'}`}>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          className={`${className} ${widthClass}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <FaWallet className="mr-2 flex-shrink-0" />
          <span className="truncate">{shortAddress}</span>
          <FiChevronDown className="ml-2 flex-shrink-0" />
        </button>
        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-56 rounded-xl bg-white shadow-luxe border border-platinum-200/60 z-50 overflow-hidden"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleCopy}
              className="w-full flex items-center px-4 py-3 text-sm text-sapphire-800 hover:bg-sapphire-50"
            >
              {copied ? (
                <FiCheck className="mr-2 text-green-600" />
              ) : (
                <FiCopy className="mr-2" />
              )}
              {copied ? 'Copied!' : 'Copy address'}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                disconnect();
                setMenuOpen(false);
              }}
              className="w-full flex items-center px-4 py-3 text-sm text-red-600 hover:bg-red-50 border-t border-platinum-100"
            >
              <FiLogOut className="mr-2" />
              Disconnect
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={fullWidth ? 'w-full' : 'inline-block'}>
      <button
        type="button"
        onClick={connect}
        disabled={isConnecting}
        className={`${className} ${widthClass} ${
          isConnecting ? 'opacity-70 cursor-not-allowed' : ''
        }`}
        aria-busy={isConnecting}
      >
        <FaWallet className="mr-2 flex-shrink-0" />
        {isConnecting ? 'Connecting…' : label}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600 max-w-xs">
          {error}
        </p>
      )}
    </div>
  );
}

export default WalletButton;
