
document.addEventListener('DOMContentLoaded',()=>{const buttons=document.querySelectorAll('[data-filter]'),items=document.querySelectorAll('[data-category]');buttons.forEach(b=>b.addEventListener('click',()=>{buttons.forEach(x=>x.classList.remove('active'));b.classList.add('active');const f=b.dataset.filter;items.forEach(i=>i.classList.toggle('hidden',f!=='all'&&i.dataset.category!==f))}))});
