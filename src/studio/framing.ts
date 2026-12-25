export interface FrameRect{x:number;y:number;width:number;height:number}
// A close-up must include the entire subject, including raised tools and hands.
export function safeSectionCrop(view:FrameRect,subject:FrameRect,requestedZoom:number,focus:{x:number;y:number},padding=8):FrameRect|undefined{
 const left=subject.x-padding,right=subject.x+subject.width+padding,top=subject.y-padding,bottom=subject.y+subject.height+padding;
 if(left<view.x||right>view.x+view.width||top<view.y||bottom>view.y+view.height)return;
 const zoom=Math.min(requestedZoom,view.width/(right-left),view.height/(bottom-top));
 if(!Number.isFinite(zoom)||zoom<=1.001)return;
 const width=view.width/zoom,height=view.height/zoom;
 const minX=Math.max(view.x,right-width),maxX=Math.min(left,view.x+view.width-width);
 const minY=Math.max(view.y,bottom-height),maxY=Math.min(top,view.y+view.height-height);
 return{x:Math.min(maxX,Math.max(minX,focus.x-width/2)),y:Math.min(maxY,Math.max(minY,focus.y-height/2)),width,height};
}
