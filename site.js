(() => {
  const search = document.querySelector('#search');
  if (search) {
    const topic = document.querySelector('#topic'), kind = document.querySelector('#kind');
    const rows = [...document.querySelectorAll('#outputs .output')], count = document.querySelector('#count');
    const simplify = text => text.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    const filter = () => {
      const q = simplify(search.value.trim());
      let visible = 0;
      for (const row of rows) {
        const match = (!topic.value || row.dataset.topic === topic.value) &&
          (!kind.value || row.dataset.kind === kind.value) &&
          (!q || simplify(row.textContent).includes(q));
        row.hidden = !match; visible += Number(match);
      }
      count.textContent = visible ? visible + ' output' + (visible === 1 ? '' : 's') : 'No matching outputs. Try a different search or reset the filters.';
    };
    search.addEventListener('input', filter);
    topic.addEventListener('change', filter);
    kind.addEventListener('change', filter);
    document.querySelector('#reset').addEventListener('click', () => {
      search.value = topic.value = kind.value = ''; filter(); search.focus();
    });
  }
  const citation = document.querySelector('#citation-data');
  if (citation) {
    const data = JSON.parse(citation.textContent), citeText = document.querySelector('#cite-text');
    const status = document.querySelector('#citation-status');
    const buttons = [...document.querySelectorAll('[data-format]')];
    for (const button of buttons) {
      button.addEventListener('click', () => {
        citeText.textContent = data[button.dataset.format];
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
        status.textContent = '';
      });
    }
    document.querySelector('#copy-citation').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(citeText.textContent); status.textContent = 'Copied to clipboard.'; }
      catch {
        const range = document.createRange(); range.selectNodeContents(citeText);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        status.textContent = 'Selected. Copy using your keyboard or device menu.';
      }
    });
    document.querySelector('#download-bib').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([data.bibtex], {type:'application/x-bibtex;charset=utf-8'}));
      const a = document.createElement('a'); a.href = url; a.download = 'ng-' + location.pathname.split('/').pop().replace('.html','') + '.bib';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = 'BibTeX citation downloaded.';
    });
  }
})();


const locationsList=[...document.querySelectorAll('.places details')],pins=[...document.querySelectorAll('.world i')];
function mark(){pins.forEach((p,i)=>p.classList.toggle('active',locationsList[i].open))}
locationsList.forEach((d,i)=>{d.addEventListener('toggle',mark);pins[i].onclick=()=>{d.open=true;mark()}});mark()
