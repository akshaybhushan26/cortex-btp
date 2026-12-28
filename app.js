const $ = id => document.getElementById(id)
let state = {}, busy = false, pending
function element(tag, text, cls) {
  const el = document.createElement(tag)
  el.textContent = text
  if (cls) el.className = cls
  return el
}
function button(text, run, cls = 'link') {
  const el = element('button', text, cls)
  el.type = 'button'
  el.onclick = run
  return el
}
async function request(action, args = {}) {
  if (busy) return
  busy = true
  $('error').textContent = $('warning').textContent = ''
  try {
    const res = await fetch('/api', {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({project:state.project, action, ...args})})
    const result = await res.json()
    if (!res.ok) throw Error(result.error || 'Request failed.')
    if (state.chat !== result.chat || action === 'ask') $('ask').reset()
    state = result
    $('modal').close()
    render()
  } catch (error) {
    $( $('modal').open ? 'warning' : 'error').textContent = error.message
  } finally { busy = false }
}
function edit(action, group) {
  const titles = {project:'Create project', record:'Record decision', revise:'Revise decision', archive:'Archive decision'}
  pending = {action, chat:state.chat}
  $('heading').textContent = titles[action]
  $('fields').replaceChildren()
  $('warning').textContent = ''
  function input(name, label, placeholder, limit) {
    const wrap = element('label', label)
    const control = element(name === 'reason' ? 'textarea' : 'input','')
    Object.assign(control, {name, placeholder, required:true, maxLength:limit})
    wrap.append(control)
    $('fields').append(wrap)
  }
  if (group) {
    pending.decision = group.id
    pending.version = group.history[0].version
    $('fields').append(element('p', group.topic + ' · ' + group.history[0].choice))
  }
  if (action === 'archive') {
    $('fields').append(element('p','Exclude this decision from future recall? History and earlier answers remain visible.'))
  } else if (action === 'project') input('name','Project name','Research project',80)
  else {
    if (!group) input('topic','Topic','e.g. Method',60)
    input('choice',group ? 'New choice' : 'Choice','What did you choose?',120)
    input('reason',group ? 'Reason for change' : 'Reason','Why?',500)
  }
  $('submit').textContent = titles[action]
  $('modal').showModal()
  ;($('fields').querySelector('input') || $('cancel')).focus()
}
$('editor').onsubmit = e => {
  e.preventDefault()
  request(pending.action, {...pending,...Object.fromEntries(new FormData(e.target))})
}
$('cancel').onclick = () => $('modal').close()
$('add').onclick = $('create').onclick = () => edit('project')
$('record').onclick = () => edit('record')
$('newchat').onclick = () => request('chat')
$('projects').onchange = e => {
  const project = Number(e.target.value)
  e.target.value = state.project
  request('open',{project})
}
$('ask').onsubmit = e => {
  e.preventDefault()
  request('ask',{chat:state.chat,question:e.target.question.value})
}
$('ask').question.onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    $('ask').requestSubmit()
  }
}
async function source(event) {
  await request('open',{chat:event.chat})
  const el = $('msg'+event.source)
  if (el) {
    el.scrollIntoView({block:'center'})
    el.focus()
  }
}
function render() {
  const active = !!state.project
  $('welcome').hidden = active
  $('workspace').hidden = !active
  $('projects').disabled = $('newchat').disabled = !active
  $('projects').replaceChildren(...state.projects.map(p=>new Option(p.name,p.id,false,p.id===state.project)))
  if (!active) return
  $('title').textContent = state.projects.find(p=>p.id===state.project).name
  $('chats').replaceChildren(...state.chats.map(c=>{
    const label = c.title || 'New conversation'
    const item = button(label,()=>request('open',{chat:c.id}),c.id===state.chat?'selected':'')
    item.title = label
    return item
  }))
  const panel = $('decisions'), feed = $('messages')
  panel.replaceChildren()
  feed.replaceChildren()
  const events = new Map()
  const expired = new Set()
  const current = state.decisions.filter(d=>!d.archived)
  if (!current.length) panel.append(element('p','No active decisions. Record a choice and its reason to start.'))
  for (const group of [...current,...state.decisions.filter(d=>d.archived)]) {
    const card = element('div','','card')
    const latest = group.history[0]
    card.append(element('small',(group.archived?'Archived · ':'Current · ')+group.topic),
      element('h3',latest.choice),element('p',latest.reason))
    if (!group.archived) card.append(button('Revise',()=>edit('revise',group)),button('Archive',()=>edit('archive',group)))
    const history = element('details','')
    history.append(element('summary','History ('+group.history.length+')'))
    for (const event of group.history) {
      events.set(event.source,event)
      if (group.archived || latest.version !== event.version) expired.add(event.source)
      history.append(element('strong',event.choice),element('p',event.reason),
        button(event.created+' UTC ↗',()=>source(event)))
    }
    card.append(history)
    panel.append(card)
  }
  if (!state.messages.length) {
    const empty = element('div','','empty')
    empty.append(element('small','New conversation'),element('h1',current.length?'What do you want to recall?':'Start with a decision.'),
      element('p',current.length?'Ask about a topic by name, or choose a question below.':'Record your first decision above. You can ask about it here or in a new conversation.'))
    for (const g of current) {
      for (const q of ['Current choice for '+g.topic+'?', 'History of '+g.topic+'?']) {
        empty.append(button(q,()=>{ $('ask').question.value=q; $('ask').question.focus() },'chip'))
      }
    }
    feed.append(empty)
  }
  for (const m of state.messages) {
    const entry = element('div','',m.role)
    entry.id = 'msg'+m.id
    entry.tabIndex = -1
    entry.append(element('small',m.role==='user'?'You':'Cortex · saved answer'),element('p',m.body))
    const sources = JSON.parse(m.evidence)
    if (sources.length && expired.has(sources[0])) {
      entry.append(element('small','Earlier answer · decision revised or archived'))
    }
    for (const id of sources) {
      if (events.has(id)) entry.append(button('Source #'+id+' ↗',()=>source(events.get(id))))
    }
    feed.append(entry)
  }
  feed.scrollTop = state.messages.length ? feed.scrollHeight : 0
}
request('start')
