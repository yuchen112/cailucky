export const PLAYER_COMMANDS=new Set(['left','right','jump','dash','dashLeft','dashRight','light','heavy','skill','skill2','super','throw']);
export function resolvePlayerCommand(m,fighter,key){
  if(!fighter||key==='light'&&fighter.stun>0)return null;
  const air=fighter.y<(fighter.groundY??546)-12;
  if(key==='dash')key=(fighter.held.left||(!fighter.held.right&&fighter.facing<0))?'dashLeft':'dashRight';
  else if(key==='skill'&&fighter.held.up)key='skillUp';
  else if(key==='skill'&&fighter.held.down)key='skillDown';
  else if(key==='heavy'&&air&&(fighter.held.down||fighter.action?.key==='air'))key='airDown';
  else if(['light','heavy'].includes(key)&&air)key='air';
  else if(['light','heavy'].includes(key)&&fighter.dash>0)key=key==='heavy'?'dashHeavy':'dashAttack';
  else if(key==='heavy'&&fighter.held.up&&m.stage==='workshop')key='launcher';
  else if(key==='heavy'&&fighter.held.down)key='sweep';

  return key;
}
