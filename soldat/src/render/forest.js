// Ancien nom du décor, gardé pour ce qui l'utilise encore : la forêt seule. Tout est dans decor/.
import { createDecor } from './decor/index.js';

export { createDecor };
export const createForest = (map, o = {}) => createDecor(map, { ...o, theme: 'foret' });
