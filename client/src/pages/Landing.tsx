import { Bot, Hash } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppAlert } from '@/components/AppAlert';
import { loadSavedAvatar, saveAvatar } from '@/components/AvatarPicker';
import { AppLogo, AuthCard, PageCenter, Subtitle } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { clearPlayerSession, savePlayerSession } from '@/helpers/playerSession';
import { getSocket, useSocketEvent } from '@/hooks/useSocket';
import { apiFetch } from '@/lib/api';
import { useApp } from '../context/AppContext';

export default function Landing() {
  const { displayName } = useApp();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const socket = getSocket();

  const [startingBots, setStartingBots] = useState(false);
  const [error, setError] = useState('');
  const pendingBotRef = useRef<{ pin: string; avatar: string } | null>(null);

  useSocketEvent<{ playerId: number; sessionId: number; username?: string }>(
    'player:joined',
    (data) => {
      const pending = pendingBotRef.current;
      if (!pending) return;
      pendingBotRef.current = null;
      savePlayerSession({
        playerId: data.playerId,
        sessionId: data.sessionId,
        username: data.username,
        avatar: pending.avatar,
        pin: pending.pin,
        locale: 'base',
      });
      if (pending.avatar) saveAvatar(pending.avatar);
      navigate(`/play/game/${data.sessionId}`);
    },
  );

  useSocketEvent<{ message: string }>('player:error', (data) => {
    if (!pendingBotRef.current) return;
    pendingBotRef.current = null;
    setStartingBots(false);
    setError(data.message);
  });

  async function handlePlayVsBots() {
    if (startingBots) return;
    setError('');
    setStartingBots(true);
    try {
      const { ok, data } = await apiFetch<{
        sessionId: number;
        pin: string;
        quizTitle: string;
        error?: string;
      }>('/api/play/bot-match', { method: 'POST', body: JSON.stringify({}) });

      if (!ok || !data?.pin) {
        setError(data?.error ?? 'Could not start solo match');
        setStartingBots(false);
        return;
      }

      clearPlayerSession();
      const avatar = user?.playAvatar?.trim() || loadSavedAvatar();
      const username = (user?.playDisplayName?.trim() || user?.username || 'Player 1').slice(0, 24);
      pendingBotRef.current = { pin: data.pin, avatar };

      socket.connect();
      socket.emit('player:join', {
        pin: data.pin,
        username,
        avatar,
        authToken: token ?? undefined,
        locale: 'base',
      });
    } catch {
      setError('Could not connect to start solo match');
      setStartingBots(false);
    }
  }

  return (
    <PageCenter>
      <AuthCard maxWidth="lg" className="max-w-[420px]">
        <div className="text-center mb-6">
          <AppLogo>{displayName}</AppLogo>
          <Subtitle className="mt-2">Real-time multiplayer quizzes</Subtitle>
        </div>
        {error && <AppAlert variant="error">{error}</AppAlert>}
        <div className="flex flex-col gap-3">
          <Button
            type="button"
            variant="default"
            size="lg"
            className="w-full"
            onClick={handlePlayVsBots}
            disabled={startingBots}
          >
            <span className="inline-flex items-center gap-2">
              <Bot className="size-4" />
              {startingBots ? 'Starting match vs 3 bots…' : 'Play Solo vs 3 Bots'}
            </span>
          </Button>
          <p className="-mt-1.5 text-center text-xs text-muted-foreground">
            No PIN needed · instant Confident?, Pointless &amp; more
          </p>
          <Button asChild variant="secondary" size="lg" className="w-full">
            <Link to="/play" className="inline-flex items-center gap-2">
              <Hash className="size-4" /> Join with Game PIN
            </Link>
          </Button>
          <div className="mt-1 flex items-center justify-center gap-3 text-sm text-muted-foreground">
            <Link to="/login" className="hover:text-foreground underline-offset-4 hover:underline">
              Host sign in
            </Link>
            <span>·</span>
            <Link
              to="/register"
              className="hover:text-foreground underline-offset-4 hover:underline"
            >
              Create account
            </Link>
          </div>
        </div>
      </AuthCard>
    </PageCenter>
  );
}
