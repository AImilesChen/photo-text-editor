const root=document.querySelector('#et-guide')
const compare=root.querySelector('#et-compare')
const slider=compare.querySelector('input')
const buttons=root.querySelectorAll('[data-view]')
function setPosition(value){
 slider.value=value
 compare.style.setProperty('--v',value+'%')
 if(value===100||value===0)compare.dataset.single=value?'before':'after'
 else delete compare.dataset.single
 slider.setAttribute('aria-valuetext',value+'% original, '+(100-value)+'% edited')
 buttons.forEach(button=>button.setAttribute('aria-pressed',String([100,0].includes(value)?Number(button.dataset.view)===(value?0:1):button.dataset.view==='2')))
}
buttons.forEach(button=>button.onclick=()=>setPosition([100,0,50][button.dataset.view]))
slider.oninput=()=>setPosition(Number(slider.value))
setPosition(50)
const lens=root.querySelector('.lens')
lens.onclick=()=>{
 const zoom=lens.getAttribute('aria-pressed')!=='true'
 lens.setAttribute('aria-pressed',String(zoom))
 lens.setAttribute('aria-label',zoom?'Show whole image':'Zoom in on the edited area')
 lens.querySelector('span').textContent=zoom?'Zoom out −':'Zoom in ＋'
}
document.querySelector('#drop').addEventListener('click',e=>{
 if(!e.target.closest('button'))document.querySelector('#drop .upload').click()
})
