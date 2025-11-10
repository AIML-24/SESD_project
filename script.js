// script.js — Smart Library Portal (LocalStorage backend)
// Globals
window.appInit = function() {
  // Set default users and example data if not present
  if (!localStorage.getItem('slp_users')) {
    const users = [
      { id: 'admin', role: 'admin', pwd: 'admin123', name: 'Administrator' },
      { id: 'student', role: 'student', pwd: 'stud123', name: 'Default Student' }
    ];
    localStorage.setItem('slp_users', JSON.stringify(users));
  }
  if (!localStorage.getItem('slp_books')) {
    localStorage.setItem('slp_books', JSON.stringify([]));
  }
  if (!localStorage.getItem('slp_members')) {
    localStorage.setItem('slp_members', JSON.stringify([]));
  }
  if (!localStorage.getItem('slp_issued')) {
    localStorage.setItem('slp_issued', JSON.stringify([])); // {bookId, memberId, issueDate, dueDate}
  }
  localStorage.setItem('slp_init', '1');
};

// Utility helpers
function getUsers(){ return JSON.parse(localStorage.getItem('slp_users')||'[]'); }
function setUsers(u){ localStorage.setItem('slp_users', JSON.stringify(u)); }
function getBooks(){ return JSON.parse(localStorage.getItem('slp_books')||'[]'); }
function setBooks(b){ localStorage.setItem('slp_books', JSON.stringify(b)); }
function getMembers(){ return JSON.parse(localStorage.getItem('slp_members')||'[]'); }
function setMembers(m){ localStorage.setItem('slp_members', JSON.stringify(m)); }
function getIssued(){ return JSON.parse(localStorage.getItem('slp_issued')||'[]'); }
function setIssued(i){ localStorage.setItem('slp_issued', JSON.stringify(i)); }

const FINE_PER_DAY = 500; // as requested
const ISSUE_LIMIT = 3;

// Auth & Navigation
function handleLogin(){
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const role = document.getElementById('role').value;
  const users = getUsers();
  const match = users.find(u => u.id === username && u.pwd === password && u.role === role);
  if (match) {
    localStorage.setItem('slp_logged', JSON.stringify({id:match.id, role:match.role, name:match.name}));
    window.location.href = 'home.html';
  } else {
    alert('Invalid credentials or role. Use admin/admin123 or student/stud123.');
  }
}
function checkAuth(){
  const logged = localStorage.getItem('slp_logged');
  if (!logged) { window.location.href = 'index.html'; return false; }
  const user = JSON.parse(logged);
  const el = document.getElementById('welcomeText');
  if (el) el.textContent = `Hi, ${user.name} (${user.role})`;
  return true;
}
function logout(){ localStorage.removeItem('slp_logged'); window.location.href='index.html'; }
function go(page){ window.location.href = page; }

// ID Generators
function nextBookId(){
  const books = getBooks();
  const last = books.length ? books[books.length-1].id : null;
  if (!last) return 'B001';
  const n = parseInt(last.slice(1)) + 1;
  return 'B' + String(n).padStart(3, '0');
}
function nextMemberId(){
  const mems = getMembers();
  const last = mems.length ? mems[mems.length-1].id : null;
  if (!last) return 'M001';
  const n = parseInt(last.slice(1)) + 1;
  return 'M' + String(n).padStart(3, '0');
}

// Books: Add
function addBook(){
  const title = document.getElementById('bookTitle').value.trim();
  const author = document.getElementById('bookAuthor').value.trim();
  const category = document.getElementById('bookCategory').value.trim();
  const copies = parseInt(document.getElementById('bookCopies').value) || 1;
  if (!title || !author || !category) { alert('Please fill all fields'); return; }
  const book = { id: nextBookId(), title, author, category, totalCopies:copies, availableCopies:copies };
  const books = getBooks();
  books.push(book);
  setBooks(books);
  alert('Book added: ' + book.id);
  // clear
  document.getElementById('bookTitle').value = '';
  document.getElementById('bookAuthor').value = '';
  document.getElementById('bookCategory').value = '';
  document.getElementById('bookCopies').value = 1;
  renderBooks();
  renderQuickStats();
}

// Render Books (hybrid card + table)
function renderBooks(){
  const container = document.getElementById('booksContainer');
  if (!container) return;
  const books = getBooks();
  container.innerHTML = '';
  books.forEach(b => {
    const div = document.createElement('div');
    div.className = 'book-card';
    div.innerHTML = `<h4>${escapeHtml(b.title)}</h4>
      <div class="book-meta">${escapeHtml(b.author)} • ${escapeHtml(b.category)}</div>
      <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;">
        <small class="muted">${b.id}</small>
        <div>
          <small class="muted">Avail: ${b.availableCopies}/${b.totalCopies}</small>
          <button class="btn" style="margin-left:8px" onclick="deleteBook('${b.id}')">Delete</button>
        </div>
      </div>`;
    container.appendChild(div);
  });
}

// Delete book (admin only)
function deleteBook(bookId){
  const logged = JSON.parse(localStorage.getItem('slp_logged')||'{}');
  if (!logged || logged.role !== 'admin') { alert('Admin only'); return; }
  let books = getBooks();
  // prevent deletion if issued
  const issued = getIssued();
  if (issued.find(i=>i.bookId===bookId)) { alert('Cannot delete book while issued'); return; }
  books = books.filter(b=>b.id!==bookId);
  setBooks(books);
  alert('Book removed: ' + bookId);
  renderBooks(); renderQuickStats();
}

// Search
function performSearch(){
  const q = document.getElementById('searchQuery').value.trim().toLowerCase();
  const results = getBooks().filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.category.toLowerCase().includes(q));
  const el = document.getElementById('searchResults');
  el.innerHTML = '';
  if (!results.length) { el.innerHTML = '<p class="muted">No results</p>'; return; }
  results.forEach(b => {
    const d = document.createElement('div');
    d.className = 'book-card';
    d.innerHTML = `<h4>${escapeHtml(b.title)}</h4><div class="book-meta">${escapeHtml(b.author)} • ${escapeHtml(b.category)}</div>
      <small class="muted">${b.id} • Avail: ${b.availableCopies}</small>`;
    el.appendChild(d);
  });
}

// Members
function addMember(){
  const name = document.getElementById('memberName').value.trim();
  let id = document.getElementById('memberId').value.trim();
  if (!name) { alert('Enter name'); return; }
  if (!id) id = nextMemberId();
  const mems = getMembers();
  if (mems.find(m=>m.id===id)) { alert('Member ID exists'); return; }
  mems.push({ id, name, borrowed: [] });
  setMembers(mems);
  alert('Member added: ' + id);
  document.getElementById('memberName').value=''; document.getElementById('memberId').value='';
  renderMembers(); renderQuickStats();
}
function renderMembers(){
  const list = document.getElementById('membersList');
  if (!list) return;
  const mems = getMembers();
  list.innerHTML = '';
  mems.forEach(m=>{
    const d = document.createElement('div');
    d.className = 'book-card';
    d.innerHTML = `<h4>${escapeHtml(m.name)}</h4><div class="book-meta">ID: ${m.id} • Borrowed: ${m.borrowed.length}</div>
      <div style="margin-top:8px"><button class="btn" onclick="deleteMember('${m.id}')">Delete</button></div>`;
    list.appendChild(d);
  });
}
function deleteMember(memberId){
  const logged = JSON.parse(localStorage.getItem('slp_logged')||'{}');
  if (!logged || logged.role !== 'admin') { alert('Admin only'); return; }
  let mems = getMembers();
  const m = mems.find(x=>x.id===memberId);
  if (m && m.borrowed.length>0){ alert('Member has borrowed books'); return; }
  mems = mems.filter(x=>x.id!==memberId);
  setMembers(mems);
  renderMembers(); renderQuickStats();
}

// Issue & Return
function issueBook(){
  const bookId = document.getElementById('issueBookId').value.trim();
  const memberId = document.getElementById('issueMemberId').value.trim();
  if (!bookId || !memberId) { alert('Fill both fields'); return; }
  const books = getBooks();
  const book = books.find(b=>b.id===bookId);
  if (!book){ alert('Book not found'); return; }
  if (book.availableCopies <= 0){ alert('No copies available'); return; }
  const mems = getMembers();
  const member = mems.find(m=>m.id===memberId);
  if (!member){ alert('Member not found'); return; }
  if (member.borrowed.length >= ISSUE_LIMIT){ alert('Member has reached issue limit'); return; }
  // check if already issued this copy to same member
  const issued = getIssued();
  if (issued.find(i=>i.bookId===bookId && i.memberId===memberId)){ alert('This member already has this book'); return; }

  // issue
  const issueDate = new Date();
  const due = new Date();
  due.setDate(issueDate.getDate()+7);
  issued.push({ bookId, memberId, issueDate: issueDate.toISOString().slice(0,10), dueDate: due.toISOString().slice(0,10) });
  setIssued(issued);
  // update book available and member borrowed list
  book.availableCopies--; setBooks(books);
  member.borrowed.push(bookId); setMembers(mems);
  alert('Book issued to ' + memberId + ' (Due: '+ due.toISOString().slice(0,10) +')');
  renderIssuedTable(); renderBooks(); renderMembers(); renderQuickStats();
}

function returnBook(){
  const bookId = document.getElementById('returnBookId').value.trim();
  const memberId = document.getElementById('returnMemberId').value.trim();
  if (!bookId || !memberId) { alert('Fill both fields'); return; }
  const issued = getIssued();
  const recIndex = issued.findIndex(i=>i.bookId===bookId && i.memberId===memberId);
  if (recIndex === -1) { alert('No such issue record'); return; }
  const record = issued[recIndex];
  // fine calc
  const today = new Date();
  const due = new Date(record.dueDate);
  let fine = 0;
  if (today > due){
    const diff = Math.ceil((today - due)/(1000*60*60*24));
    fine = diff * FINE_PER_DAY;
  }
  // remove from issued
  issued.splice(recIndex,1); setIssued(issued);
  // update book & member
  const books = getBooks(); const book = books.find(b=>b.id===bookId);
  if (book) { book.availableCopies++; setBooks(books); }
  const mems = getMembers(); const member = mems.find(m=>m.id===memberId);
  if (member){ member.borrowed = member.borrowed.filter(x=>x!==bookId); setMembers(mems); }
  alert('Book returned. Fine: ₹' + fine);
  renderIssuedTable(); renderBooks(); renderMembers(); renderQuickStats();
}

// Render issued table
function renderIssuedTable(){
  const table = document.getElementById('issuedTable');
  if (!table) return;
  const tbody = table.querySelector('tbody'); tbody.innerHTML = '';
  const issued = getIssued(); const books = getBooks(); const mems = getMembers();
  issued.forEach(r=>{
    const book = books.find(b=>b.id===r.bookId) || {title:r.bookId};
    const mem = mems.find(m=>m.id===r.memberId) || {name:r.memberId};
    // fine if overdue
    const due = new Date(r.dueDate); const today = new Date();
    let fine = 0; let cls = '';
    if (today > due){ const diff = Math.ceil((today - due)/(1000*60*60*24)); fine = diff * FINE_PER_DAY; cls='style="color:#ff6ec7;font-weight:700"'; }
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(book.title)} <small class="muted">${r.bookId}</small></td>
      <td>${escapeHtml(mem.name)} <small class="muted">${r.memberId}</small></td>
      <td>${r.issueDate}</td><td>${r.dueDate}</td><td ${cls}>${fine}</td>`;
    tbody.appendChild(tr);
  });
}

// View borrowed by member
function viewBorrowed(){
  const mid = document.getElementById('viewMemberId').value.trim();
  const list = document.getElementById('borrowedList'); list.innerHTML = '';
  if (!mid) return alert('Enter Member ID');
  const members = getMembers(); const m = members.find(x=>x.id===mid);
  if (!m) return alert('Member not found');
  if (!m.borrowed.length) return list.innerHTML = '<p class="muted">No borrowed books</p>';
  const books = getBooks();
  m.borrowed.forEach(bid=>{
    const b = books.find(bb=>bb.id===bid) || {title:bid};
    const d = document.createElement('div'); d.className='book-card';
    d.innerHTML = `<h4>${escapeHtml(b.title)}</h4><div class="muted">${bid}</div>`;
    list.appendChild(d);
  });
}

// Reports & Quick Stats
function renderQuickStats(){
  const el = document.getElementById('quickStats');
  if (!el) return;
  const totalBooks = getBooks().length;
  const issuedCount = getIssued().length;
  const members = getMembers().length;
  el.innerHTML = `<div style="display:flex;gap:12px;flex-wrap:wrap;">
    <div class="neon-card" style="padding:12px"><strong>Total Books</strong><div class="muted">${totalBooks}</div></div>
    <div class="neon-card" style="padding:12px"><strong>Issued</strong><div class="muted">${issuedCount}</div></div>
    <div class="neon-card" style="padding:12px"><strong>Members</strong><div class="muted">${members}</div></div>
  </div>`;
}

function renderReports(){
  const area = document.getElementById('reportArea');
  if (!area) return;
  const totalBooks = getBooks().length;
  const issuedCount = getIssued().length;
  const members = getMembers().length;
  const overdue = getIssued().filter(r=> new Date(r.dueDate) < new Date()).length;
  area.innerHTML = `<div class="neon-card" style="padding:12px">
    <p><strong>Total Books:</strong> ${totalBooks}</p>
    <p><strong>Issued:</strong> ${issuedCount}</p>
    <p><strong>Members:</strong> ${members}</p>
    <p><strong>Overdue:</strong> ${overdue}</p>
  </div>`;
}

// Helper
function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
