import {forwardRef} from 'react';
export function destination(path:string){
 if(path.startsWith('/#'))return '#landing?section='+path.slice(2);
 if(path.includes('onboarding'))return '#onboarding';
 if(path.includes('materials'))return '#materials'+(path.includes('?')?'?'+path.split('?')[1]:'');
 if(path==='/demo')return '#lesson';
 if(path==='/home'||path==='/welcome')return '#dashboard';
 if(path==='/account'||path==='/settings')return '#account';
 if(path==='/terms'||path==='/privacy')return '#account';
 return '#landing';
}
export const Link=forwardRef<HTMLAnchorElement,React.AnchorHTMLAttributes<HTMLAnchorElement>&{href:string;locale?:string}>(({href,locale,onClick,...props},ref)=><a {...props} ref={ref} href={destination(href)} onClick={event=>{if(locale)window.dispatchEvent(new CustomEvent('preview-locale',{detail:locale}));onClick?.(event);}}/>);
Link.displayName='PreviewLink';
export function usePathname(){const name=location.hash.slice(1).split('?')[0];return name==='lesson'?'/demo':name==='landing'?'/':'/'+name;}
export function useRouter(){return {push:(path:string)=>{location.hash=destination(path);},refresh:()=>{},replace:(_path:string,options:{locale:string})=>window.dispatchEvent(new CustomEvent('preview-locale',{detail:options.locale}))};}
