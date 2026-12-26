// Context: tracks whether AppLayout already renders the centralized global Footer
import { createContext, useContext } from 'react';

export const FooterHostContext = createContext(false);

export const useIsInsideFooterHost = () => useContext(FooterHostContext);
