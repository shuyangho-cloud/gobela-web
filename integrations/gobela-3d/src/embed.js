import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/600.css';
import './style.css';
import './responsive.css';
import './embed.css';
import {createIcons,Move,Pause,Play} from 'lucide';
import {initBelaScene} from './scene.js';
createIcons({icons:{Move,Pause,Play},attrs:{'stroke-width':1.8}});
initBelaScene();
