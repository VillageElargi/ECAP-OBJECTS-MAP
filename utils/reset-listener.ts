// FICHIER PARTAGÉ — source : ECAP-SERVER/client/reset-listener.ts.
// Copié dans cinder, lights-out et ObjectsFinder par `npm run sync:client` (dans ECAP-SERVER/) ;
// ne pas modifier les copies.
// Une réinitialisation crée une nouvelle partie : un changement d'identifiant la signale, y compris
// à un appareil qui était hors ligne au moment du reset, dès sa reconnexion.
import { io } from "socket.io-client";

const REFUSED_RETRY_MS = 3000;
const ACK_TIMEOUT_MS = 4000;

export type PropLanguage = "fr" | "en" | "de" | "it";

// Résumé de la partie envoyé aux accessoires.
export type PropState = {
  gameId: string;
  // Tous les matchs de Cinder trouvés : ObjectsFinder est déverrouillé.
  cinderSolved: boolean;
  language: PropLanguage;
};

type PropClientOptions = {
  url: string;
  app: string;
  onReset?: () => void;
  onState?: (state: PropState) => void;
  refusedRetryMs?: number;
  ackTimeoutMs?: number;
};

type CommandAck = { status: "applied" | "noop" | "rejected"; code?: string };

const randomId = () => Math.random().toString(36).slice(2, 12);

export const connectProp = ({
  url,
  app,
  onReset,
  onState,
  refusedRetryMs = REFUSED_RETRY_MS,
  ackTimeoutMs = ACK_TIMEOUT_MS,
}: PropClientOptions) => {
  const clientId = `${app}-${randomId()}`;
  let known: PropState | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  // Fin de Cinder pas encore confirmée par le serveur, rattachée à la partie où elle a eu lieu
  // (null : survenue avant toute connexion, donc dans la partie en cours).
  let solved: { id: string; gameId: string | null; sending: boolean } | null =
    null;

  const socket = io(url, {
    transports: ["websocket"],
    auth: { role: "prop", clientId },
  });

  // Réémise à chaque connexion tant que le serveur ne l'a pas confirmée ; le même identifiant
  // garantit un seul effet.
  const sendSolved = () => {
    const pending = solved;

    if (!pending || pending.sending || !known || !socket.connected) return;

    if (pending.gameId === null) pending.gameId = known.gameId;

    if (known.cinderSolved || pending.gameId !== known.gameId) {
      solved = null;
      return;
    }

    pending.sending = true;
    socket
      .timeout(ackTimeoutMs)
      .emit(
        "game:command",
        {
          id: pending.id,
          type: "cinder.solve",
          gameId: pending.gameId,
          payload: {},
        },
        (error: Error | null, ack?: CommandAck) => {
          pending.sending = false;
          if (solved !== pending || stopped) return;

          if (error || !ack) {
            sendSolved();
            return;
          }

          if (ack.status === "rejected") {
            console.warn("Fin de Cinder refusée :", ack.code);
          }
          solved = null;
        },
      );
  };

  socket.on("game:id", (state: PropState) => {
    const previous = known;
    known = state;

    if (previous !== null && state.gameId !== previous.gameId) onReset?.();
    onState?.(state);
    sendSolved();
  });

  // Socket.IO ne réessaie pas seul après un refus du serveur : celui-ci peut être mis à jour.
  socket.on("connect_error", () => {
    if (!socket.active) {
      retry = setTimeout(() => socket.connect(), refusedRetryMs);
    }
  });

  return {
    // Signale que tous les matchs de Cinder sont trouvés, même hors ligne : remis dès la reconnexion.
    reportCinderSolved: () => {
      if (known?.cinderSolved || solved) return;

      solved = {
        id: `${clientId}-cinder-${randomId()}`,
        gameId: known?.gameId ?? null,
        sending: false,
      };
      sendSolved();
    },
    stop: () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      socket.disconnect();
    },
  };
};

export const listenForGameReset = (
  options: Omit<PropClientOptions, "onState">,
) => connectProp(options).stop;
