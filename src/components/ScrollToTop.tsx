// Navigation & Scroll restoration: resets viewport and AppLayout main scroll container to top on route change
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp } from 'lucide-react';

const ScrollToTop = () => {
  const { pathname, search } = useLocation();
  const [isVisible, setIsVisible] = useState(false);

  // Immediately scroll both window and AppLayout <main> container to top on every route navigation
  useEffect(() => {
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const mainEl = document.querySelector('main');
      if (mainEl) {
        mainEl.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        mainEl.scrollTop = 0;
      }
    };

    resetScroll();
    const rafId = requestAnimationFrame(resetScroll);
    const timerId = window.setTimeout(resetScroll, 50);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [pathname, search]);

  useEffect(() => {
    const toggleVisibility = (e?: Event) => {
      const target = e?.target as HTMLElement | Document | null;
      const mainEl = document.querySelector('main');
      const offset =
        (target && target !== document && 'scrollTop' in target ? (target as HTMLElement).scrollTop : 0) ||
        mainEl?.scrollTop ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;
      setIsVisible(offset > 300);
    };

    window.addEventListener('scroll', toggleVisibility, true);
    return () => window.removeEventListener('scroll', toggleVisibility, true);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={scrollToTop}
          className="fixed bottom-20 md:bottom-6 left-4 z-[130] bg-primary text-primary-foreground p-2.5 rounded-md shadow-lg hover:bg-primary/90 transition-all duration-200 cursor-pointer"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Scroll to top"
        >
          <ChevronUp className="h-6 w-6" />
        </motion.button>
      )}
    </AnimatePresence>
  );
};

export default ScrollToTop;
// Reviewed: academic catalog & interface consistency check (v2.0.51)
