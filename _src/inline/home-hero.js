// The hero's photograph is the tower in the light of this hour of the Miami sun: the night's still once the sun stands
// 0.8 degrees under the horizon (where the tower's drawing turns to night, model.js miamiSun), the golden hour's while
// it is up. It is chosen here, just under the picture and before anything is fetched, so only one file is ever asked
// for, and the browser picks its density. (The sun's height from its declination and hour angle, as model.js solar.)
// The hero carries the still's name (data-still), for the page's styles and for the tests.
(function(){var i=document.getElementById('heroStill');if(!i)return;
var R=Math.PI/180,d=Date.now()/864e5-10957.5,g=(357.529+.98560028*d)*R,L=(280.459+.98564736*d+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,e=(23.439-3.6e-7*d)*R,
ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),ha=((18.697374558+24.06570982441908*d)%24*15-80.1918)*R-ra,la=25.7617*R,
el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha))/R,k=el<-.8?'night':'gold',f='/hero/bay-'+k;
i.srcset=f+'-1x.webp 1100w, '+f+'-2x.webp 2074w';i.src=f+'-1x.webp';i.parentNode.dataset.still=k})();
