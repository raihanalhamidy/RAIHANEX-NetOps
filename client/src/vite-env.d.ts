/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_COPILOT_NAME?: string;
  readonly VITE_ISP_DOMAIN?: string;
  readonly VITE_CURRENCY_CODE?: string;
  readonly VITE_CURRENCY_LOCALE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
