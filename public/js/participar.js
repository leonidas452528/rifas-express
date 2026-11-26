document.addEventListener('DOMContentLoaded', ()=>{
  const montoInput = document.getElementById('monto');
  const info = document.getElementById('info-cifras');
  const form = document.getElementById('form-participar');
  const result = document.getElementById('result');

  function getDigitsForAmount(amount){
    for(const r of ranges){
      if(amount >= r.min && (r.max === Infinity || amount <= r.max)) return r.digits;
    }
    return ranges[0].digits;
  }

  montoInput.addEventListener('input', ()=>{
    const val = Number(montoInput.value) || 0;
    if(val <= 0) return info.textContent = 'Ingrese monto para ver cuántas cifras le corresponden.';
    const d = getDigitsForAmount(val);
    info.textContent = `Corresponden ${d} cifra(s) para este monto.`;
  });

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const data = new FormData(form);
    const payload = {};
    for(const [k,v] of data.entries()) payload[k]=v;

    if(!payload.nombre || !payload.email || !payload.contacto || !payload.monto){
      alert('Complete todos los campos');
      return;
    }

    const res = await fetch('/api/participar', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const j = await res.json();
    if(j.error) return alert(j.error);

    const p = j.participant;
    const id = p && p.id;
    if(id){
      result.style.display='block';
      result.innerHTML = `<div class="ticket-big"><h3>Tu número</h3><div class="numero">${p.numero}</div><div class="meta">Nombre: ${p.nombre}</div><div class="actions"><a class="btn" href="/confirmacion/${p.id}">Ver ticket</a></div></div>`;
      form.reset();
    } else {
      alert('Registro completado');
    }
  });
});
