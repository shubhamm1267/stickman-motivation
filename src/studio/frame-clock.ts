const interval=1000/60;
/** Keep a stable 60 Hz phase instead of resetting the deadline to every late RAF. */
export function nextFrameDeadline(now:number,next:number):number|undefined{
 if(now+.8<next)return;
 return next+Math.max(1,Math.floor((now-next)/interval)+1)*interval;
}
