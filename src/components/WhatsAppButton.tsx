// Support: floating green Phone Call Contact Us button opening the structured callback request modal
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import ContactUsModal from './ContactUsModal';

const WhatsAppButton = () => {
  const { user } = useAuth();
  const [isHovered, setIsHovered] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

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
        
        {/* WhatsApp Button with refined mobile size */}
        <button
          className="
            w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#25D366] hover:bg-[#20BA5A] 
            text-white shadow-lg flex items-center justify-center
            transition-all duration-300 hover:scale-110 active:scale-95
            relative overflow-hidden cursor-pointer
          "
          aria-label="Contact us on WhatsApp"
        >
          <svg width="24" height="24" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="sm:w-7 sm:h-7 relative z-10">
            <path d="M27.6 4.37A15.86 15.86 0 0 0 16 0C7.16 0 0 7.16 0 16a15.9 15.9 0 0 0 2.14 8L0 32l8.22-2.16A15.9 15.9 0 0 0 16 32c8.84 0 16-7.16 16-16 0-4.28-1.67-8.3-4.4-11.63zM16 29.33a13.23 13.23 0 0 1-6.74-1.84l-.48-.29-5 1.31 1.33-4.87-.31-.5A13.23 13.23 0 0 1 2.67 16C2.67 8.64 8.64 2.67 16 2.67S29.33 8.64 29.33 16 23.36 29.33 16 29.33zm7.26-9.9c-.4-.2-2.36-1.16-2.72-1.3-.37-.13-.63-.2-.9.2-.26.4-1.02 1.3-1.25 1.56-.23.27-.46.3-.86.1a10.86 10.86 0 0 1-3.19-1.97 11.94 11.94 0 0 1-2.2-2.74c-.23-.4-.02-.61.17-.81.18-.18.4-.46.6-.69.2-.23.26-.4.4-.66.13-.27.06-.5-.03-.7-.1-.2-.9-2.16-1.23-2.96-.32-.78-.65-.67-.9-.68-.23 0-.49-.02-.76-.02s-.69.1-1.06.5c-.36.4-1.38 1.35-1.38 3.29 0 1.94 1.41 3.82 1.61 4.08.2.27 2.78 4.24 6.73 5.94.94.4 1.67.65 2.24.83.94.3 1.8.26 2.47.16.75-.11 2.32-.95 2.65-1.87.32-.92.32-1.7.22-1.87-.1-.17-.36-.27-.76-.47z" fill="white"/>
          </svg>
          
          {/* Ripple effect */}
          <span className="absolute inset-0 rounded-full bg-[#25D366] opacity-20 animate-ping" />
        </button>
      </div>
    </div>
  );
};

export default WhatsAppButton;
// Reviewed: academic catalog & interface consistency check (v2.0.112)