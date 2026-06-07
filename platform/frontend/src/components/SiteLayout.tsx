import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { fetchWallet, isLoggedIn } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { FooterNav } from './layout/FooterNav';
import { formatWalletMenuValues, MobileMenu } from './layout/MobileMenu';
import { SiteHeader } from './layout/SiteHeader';

export function SiteLayout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [walletGold, setWalletGold] = useState<string>();
  const [walletEstimated, setWalletEstimated] = useState<string>();

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    if (!user || !isLoggedIn()) {
      setWalletGold(undefined);
      setWalletEstimated(undefined);
      return;
    }
    void (async () => {
      try {
        const w = await fetchWallet();
        const formatted = formatWalletMenuValues(w.balanceGoldGrams, w.estimatedTotalRial);
        setWalletGold(formatted.gold);
        setWalletEstimated(formatted.estimated);
      } catch {
        /* ignore */
      }
    })();
  }, [user]);

  return (
    <>
      <SiteHeader onOpenMenu={openMenu} />
      <MobileMenu
        open={menuOpen}
        onClose={closeMenu}
        walletGold={walletGold}
        walletEstimated={walletEstimated}
      />
      <Outlet />
      <FooterNav />
    </>
  );
}

/** @deprecated use PageHeader from layout/PageShell */
export { PageHeader } from './layout/PageShell';
