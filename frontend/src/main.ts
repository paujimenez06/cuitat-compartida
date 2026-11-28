import { startGame } from './app';
import './style.css';

const game = startGame();
if (import.meta.hot) import.meta.hot.dispose(() => game.dispose());
