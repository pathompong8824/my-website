const { app } = require('@azure/functions');
const sql = require('mssql');

let pool;
async function getPool() {
  if (!pool) pool = await sql.connect(process.env.DB_CONNECTION);
  return pool;
}

app.http('todos', {
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  authLevel: 'anonymous',
  route: 'todos/{id?}',
  handler: async (req, ctx) => {
    try {
      const p = await getPool();
      const id = req.params.id;

      if (req.method === 'GET') {
        const r = await p.request().query('SELECT id, title, done FROM Todos ORDER BY id DESC');
        return { jsonBody: r.recordset };
      }

      if (req.method === 'POST') {
        const { title } = await req.json();
        if (!title) return { status: 400, jsonBody: { error: 'title required' } };
        const r = await p.request()
          .input('title', sql.NVarChar(200), title)
          .query('INSERT INTO Todos (title) OUTPUT INSERTED.* VALUES (@title)');
        return { status: 201, jsonBody: r.recordset[0] };
      }

      if (req.method === 'PUT') {
        const { title, done } = await req.json();
        await p.request()
          .input('id', sql.Int, id)
          .input('title', sql.NVarChar(200), title)
          .input('done', sql.Bit, done ? 1 : 0)
          .query('UPDATE Todos SET title = @title, done = @done WHERE id = @id');
        return { jsonBody: { ok: true } };
      }

      if (req.method === 'DELETE') {
        await p.request().input('id', sql.Int, id).query('DELETE FROM Todos WHERE id = @id');
        return { jsonBody: { ok: true } };
      }
    } catch (e) {
      ctx.error(e);
      return { status: 500, jsonBody: { error: 'server error' } };
    }
  }
});
