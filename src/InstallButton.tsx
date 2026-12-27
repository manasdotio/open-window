import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<unknown> };
let pending: InstallPrompt | undefined;
// Listen before the user opens settings. The browser decides when installation is available.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pending = event as InstallPrompt;
});
window.addEventListener("appinstalled", () => {
  pending = undefined;
});

export function InstallButton() {
  const [offer, setOffer] = useState(pending);
  useEffect(() => {
    const sync = () => setOffer(pending);
    sync();
    window.addEventListener("beforeinstallprompt", sync);
    window.addEventListener("appinstalled", sync);
    return () => {
      window.removeEventListener("beforeinstallprompt", sync);
      window.removeEventListener("appinstalled", sync);
    };
  }, []);
  if (!offer) return null;
  return (
    <button
      className="master"
      onClick={() => {
        pending = undefined;
        setOffer(undefined);
        void offer.prompt().catch(() => {});
      }}
    >
      <Download />
      Install Open Window
    </button>
  );
}
