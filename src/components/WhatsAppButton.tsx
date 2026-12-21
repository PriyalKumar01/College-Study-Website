// Support: floating green Phone Call Contact Us button opening the structured callback request modal
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import ContactUsModal from './ContactUsModal';

const HIDDEN_ROUTES = ['/admin', '/admin-portal', '/owner', '/owner-dashboard'];

const WhatsAppButton = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [isHovered, setIsHovered] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  if (HIDDEN_ROUTES.some((r) => location.pathname === r || location.pathname.startsWith(`${r}/`))) {
    return null;
  }

  return (
    <>
      <div className={`fixed right-4 sm:right-6 ${user ? 'bottom-[76px] md:bottom-6' : 'bottom-4 md:bottom-6'} z-[140]`}>
        <div
          className="relative flex items-center cursor-pointer group"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onClick={() => setModalOpen(true)}
        >
          {/* Hover tooltip label (Desktop only) */}
          <div
            className={`
              hidden sm:block absolute right-16 bg-white dark:bg-slate-800 
              text-slate-800 dark:text-white px-3.5 py-1.5 rounded-md 
              shadow-lg border border-slate-200 dark:border-slate-700 whitespace-nowrap font-semibold text-xs
              transition-all duration-300 ease-in-out
              ${isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-6 pointer-events-none'}
            `}
          >
            Contact Us
          </div>

          {/* Crisp Android-style Green Floating Phone Call Button */}
          <button
            type="button"
            className="
              w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#16A34A] hover:bg-[#15803D]
              text-white shadow-[0_8px_24px_rgba(22,163,74,0.4)] flex items-center justify-center
              transition-all duration-300 hover:scale-105 active:scale-95
              relative overflow-hidden cursor-pointer border-2 border-white/85 dark:border-emerald-300/30
            "
            aria-label="Contact Us Support Request"
          >
            {/* Official Material/Android crisp filled handset SVG */}
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-6 h-6 sm:w-7 sm:h-7 text-white relative z-10 drop-shadow-xs"
              aria-hidden="true"
            >
              <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 0 0-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
            </svg>
            <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-20 animate-ping" />
          </button>
        </div>
      </div>

      <ContactUsModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
};

export default WhatsAppButton;
