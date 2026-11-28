import { startGame } from './app';
import './style.css';

const game = startGame();
// Development only: lets tests and debugging reach the running game (engine, view, city). Not in production builds.
if (import.meta.env.DEV) (window as unknown as { __game?: typeof game }).__game = game;
if (import.meta.hot) import.meta.hot.dispose(() => game.dispose());
