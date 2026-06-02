import { PHASE } from '../../shared/events.js';
import { useGameStore } from './store.js';
import HomeScreen from './screens/HomeScreen.jsx';
import LobbyScreen from './screens/LobbyScreen.jsx';
import VotingScreen from './screens/VotingScreen.jsx';
import GameScreen from './screens/GameScreen.jsx';
import RoundSummaryScreen from './screens/RoundSummaryScreen.jsx';
import WinScreen from './screens/WinScreen.jsx';
import Toast from './components/Toast.jsx';

export default function App() {
  const { state, actions } = useGameStore();
  const { room, roomCode, gameOver } = state;

  let screen;
  if (!roomCode || !room) {
    screen = <HomeScreen state={state} actions={actions} />;
  } else if (gameOver && room.phase === PHASE.FINISHED) {
    screen = <WinScreen state={state} actions={actions} />;
  } else if (room.phase === PHASE.LOBBY) {
    screen = <LobbyScreen state={state} actions={actions} />;
  } else if (room.phase === PHASE.VOTING) {
    screen = <VotingScreen state={state} actions={actions} />;
  } else if (room.phase === PHASE.PLAYING) {
    screen = <GameScreen state={state} actions={actions} />;
  } else if (room.phase === PHASE.BETWEEN_ROUNDS) {
    screen = <RoundSummaryScreen state={state} actions={actions} />;
  } else if (room.phase === PHASE.FINISHED) {
    screen = <WinScreen state={state} actions={actions} />;
  } else {
    screen = <HomeScreen state={state} actions={actions} />;
  }

  return (
    <div className="app">
      {!state.connected && <div className="banner">Bağlantı kuruluyor…</div>}
      {state.error && <div className="banner error">{state.error}</div>}
      {screen}
      <Toast toasts={state.toasts} />
    </div>
  );
}
