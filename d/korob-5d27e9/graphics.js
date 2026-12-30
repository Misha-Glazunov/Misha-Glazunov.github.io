/* Рисунки: цвета групп, силуэты товаров, поддон. */
const C={Стаканы:'var(--group-cups,#1f7a8c)',Крышки:'var(--group-lids,#6b5ca5)',Коробки:'var(--group-boxes,#c0803a)',Пакеты:'var(--group-bags,#8a6d3b)',Салфетки:'var(--group-napkins,#d1495b)',Сиропы:'var(--group-syrups,#5b8c3a)',Разобрать:'var(--color-error-text,#a93010)'};
// силуэты в одном масштабе: стакан 100 мл заметно меньше стакана 450 мл
function glyph(p){const col=/крафт/i.test(p.name)?'#c99a5b':/чёрн/.test(p.name)?'#2b3135':'#fff',st='stroke="#12292e" stroke-width="1.6" stroke-linejoin="round"';let b='';const v=+(p.name.match(/(\d+) мл/)||[])[1],d=+(p.name.match(/d(\d+)/)||[])[1];
 if(p.group==='Стаканы'){const h=14+v/450*28,w=d/90*26;b=`<path d="M${22-w/2} ${46-h}h${w}l${-w*.13} ${h}h${-w*.74}z" fill="${col}" ${st}/><path d="M${20.5-w/2} ${46-h}h${w+3}" ${st}/>`}
 else if(p.group==='Крышки'){const w=d/90*32;b=`<path d="M${22-w/2} 45v-4h${w}v4zM${22-w*.4} 41l2-6h${w*.8-4}l2 6z" fill="${col}" ${st}/>`}
 else if(p.group==='Сиропы')b=`<path d="M19 6h6v9c0 3 6 4 6 10v21H13V25c0-6 6-7 6-10z" fill="#fff" ${st}/><path d="M13 29h18v9H13z" fill="${({ваниль:'#efe6d6',карамель:'#c77b30',кокос:'#e9e4da',мята:'#7cc4a4'})[p.attrs.Вкус]||'#9a6a43'}" ${st}/>`;
 else if(p.group==='Пакеты')b=`<path d="M12 14h20v32H12z" fill="#c99a5b" ${st}/><path d="M12 14l4 5v27M32 14l-4 5" fill="none" ${st}/>${/ручк/.test(p.name)?`<path d="M17 14c0-9 10-9 10 0" fill="none" ${st}/>`:''}`;
 else if(p.group==='Салфетки')b=`<path d="M8 45V32l6-5h22v13l-6 5z" fill="#fff" ${st}/><path d="M8 32h22v13M30 32l6-5M8 36h22M8 40h22" fill="none" ${st}/>`;
 else if(/Салатник/.test(p.name)){const w=v>500?34:26;b=`<path d="M${22-w/2} 30h${w}l-4 16h${8-w}z" fill="#c99a5b" ${st}/>`}
 else b=`<path d="M6 45V31l7-6h26v14l-7 6z" fill="${/бургер|эклер/.test(p.name)?'#c99a5b':'#fff'}" ${st}/><path d="M6 31h26v14M32 31l7-6" fill="none" ${st}/>`;
 return `<svg width="44" height="50" viewBox="0 0 44 50" aria-hidden="true">${b}</svg>`}
function pallet(t){const full=t&&t%Order.PALLET===0?Order.PALLET:t%Order.PALLET,X=36,Y=20,H=36,pt=(i,j,k)=>[180+(i-j)*X,120+(i+j)*Y-k*H+82],poly=(a,f)=>`<path d="M${a.map(p=>p.join(' ')).join('L')}Z" fill="${f}" stroke="var(--pal-line,#24282c)" stroke-width="1.5" stroke-linejoin="round"/>`;let o='';
 const cube=(i,j,k,a,b,h,c)=>poly([pt(i,j,k+h),pt(i+a,j,k+h),pt(i+a,j+b,k+h),pt(i,j+b,k+h)],c[0])+poly([pt(i,j+b,k+h),pt(i+a,j+b,k+h),pt(i+a,j+b,k),pt(i,j+b,k)],c[1])+poly([pt(i+a,j,k+h),pt(i+a,j+b,k+h),pt(i+a,j+b,k),pt(i+a,j,k)],c[2]);
 o+=[0,1.35,2.7].map(j=>cube(0,j,-.42,4,.3,.27,['#8b7657','#6d5b41','#594a35'])).join('')+cube(0,0,-.15,4,3,.13,['#a58d69','#7e6a4c','#66563d']);
 for(let n=0;n<full;n++){const k=n/12|0,m=n%12,j=m/4|0,i=m%4,s=(n*7)%3;o+=cube(i,j,k,1,1,1,[['#e2b172','#dba968','#e8ba7f'][s],['#bb8646','#b48040','#c28d4d'][s],['#96682f','#8f622b','#9d6f36'][s]]);const a=pt(i,j+.42,k+1),b=pt(i+1,j+.42,k+1),c=pt(i+1,j+.58,k+1),d=pt(i,j+.58,k+1);o+=`<path d="M${a}L${b}L${c}L${d}Z" fill="#f3dfbd" opacity=".75"/>`}
 // пустые места в верхнем слое
 if(full%12)for(let m=full%12;m<12;m++){const k=full/12|0,j=m/4|0,i=m%4,q=[pt(i,j,k),pt(i+1,j,k),pt(i+1,j+1,k),pt(i,j+1,k)];o+=`<path d="M${q.map(p=>p.join(' ')).join('L')}Z" fill="none" stroke="var(--pal-gap,#e2b172)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>`}
 return `<svg viewBox="30 18 336 350" role="img" aria-label="На поддоне ${full} коробок из ${Order.PALLET}">${o}</svg>`}
