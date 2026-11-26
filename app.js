//Importações 
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const Mustache = require('mustache');

const app = express();

app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

app.use((req, res, next) => {
    const metodo = String(req.body?._method || req.method).toUpperCase();
    if (req.method === 'POST' && ['PUT', 'DELETE'].includes(metodo)) {
        req.method = metodo;
    }
    next();
});

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    dateStrings: true
})

//Funções Auxiliares
function mostrar(nome, dados = {}){
    const arquivo = path.join(__dirname, 'sistema', `${nome}.html`)
    return Mustache.render(fs.readFileSync(arquivo, 'utf8'), dados)
}

function criptografar(texto){
    const cifra = crypto.createCipheriv(
        'aes-256-cbc', 
        process.env.CRIPTO_CHAVE, 
        process.env.CRIPT_IV
    )

    return cifra.update(texto, 'utf8', 'hex') + cifra.final('hex')
}

function descriptografar(texto){
    const decifra = crypto.createDecipheriv(
        'aes-256-cbc', 
        process.env.CRIPTO_CHAVE, 
        process.env.CRIPT_IV
    )
    return decifra.update(texto, 'hex', 'utf8') + decifra.final('utf8')
}

async function excluir(res, tabela, id, volta, motivo) {
    try {
        await db.query(
            `DELETE FROM ${tabela} WHERE id = ?`,
            [id]
        );
        res.redirect(volta);
    } catch (erro) {
        if (erro.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).send(
                `<p>Não foi possível excluir: ${motivo}</p>
                 <p><a href="${volta}">Voltar</a></p>`
            );
        }
        console.error(erro);
        return res.status(500).send(
            `<p>Erro ao excluir.</p>
             <p><a href="${volta}">Voltar</a></p>`
        );
    }
}

async function mostrarPlanos(res, req, erro = null) {
    const [planos] = await db.query(`
        SELECT
            plano_tratamento.*,
            paciente.nome AS paciente_nome
        FROM plano_tratamento
        JOIN paciente
            ON paciente.id = plano_tratamento.paciente_id
        ORDER BY plano_tratamento.id
    `);

    const [listaPacientes] = await db.query(
        'SELECT id, nome FROM paciente'
    );

    const editar = planos.find(
        plano => String(plano.id) === req.query.editar
    );

    const pacientes = listaPacientes.map((paciente) => ({
        ...paciente,
        selecionado:
            editar &&
            paciente.id === editar.paciente_id
                ? 'selected'
                : ''
    }));

    res.send(mostrar('planos', {
        planos,
        pacientes,
        erro,
        editando: Boolean(editar),
        acao: editar
            ? `/planos/${editar.id}`
            : '/planos',
        form: editar || {}
    }));
}

// Login
app.get('/', (req, res) => res.send(mostrar('login')))

app.post('/login', async (req, res) => {
    const {email, senha} = req.body
    const [usuarios] = await db.query('SELECT * FROM usuario WHERE email = ?', [email])
    const usuario = usuarios[0]

    //Erro de Login
    if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
        return res.send(mostrar('login', {erro: 'Email ou senha inválidos'}))
    }

    //Gerar Token JWT
    const token = jwt.sign(
        {id: usuario.id, nome: usuario.nome},
        process.env.JWT_SECRET,
        {expiresIn: '1h'}
    )

    //Resposta
    res.cookie('token', token, {httpOnly: true})
    res.redirect('/principal')
})

app.post('/sair', (req, res) => {
    res.clearCookie('token')
    res.redirect('/')
})

app.use((req, res, next) => {
    try {
        req.usuario = jwt.verify(req.cookies.token, process.env.JWT_SECRET)
        next()
    } catch (erro) {
        res.redirect('/')
    }
})

app.get('/principal', (req, res) => {
    res.send(mostrar('principal', {usuario: req.usuario}))
})

//Lógica de Pacientes
app.get('/pacientes', async (req, res) => {
    const busca = req.query.busca || '';

    const [lista] = await db.query(
        'SELECT * FROM paciente WHERE nome LIKE ?',
        [`%${busca}%`]
    );

    const pacientes = lista.map((paciente) => ({
        ...paciente,
        cpf: descriptografar(paciente.cpf)
    }));

    const editar = pacientes.find(
        paciente => String(paciente.id) === req.query.editar
    );

    res.send(mostrar('pacientes', {
        busca,
        pacientes,
        editando: Boolean(editar),
        acao: editar
            ? `/pacientes/${editar.id}`
            : '/pacientes',
        form: editar || {}
    }));
});

app.post('/pacientes', async (req, res) => {
    const {nome, cpf, telefone, email} = req.body
    await db.query(
        'INSERT INTO paciente (nome, cpf, telefone, email) VALUES (?, ?, ?, ?)', [nome, criptografar(cpf), telefone, email]
    )
    res.redirect('/pacientes')
})

app.put('/pacientes/:id', async (req, res) => {
    const {nome, cpf, telefone, email} = req.body
    await db.query(
        'UPDATE paciente SET nome = ?, cpf = ?, telefone = ?, email = ? WHERE id = ?', [nome, criptografar(cpf), telefone, email, req.params.id]
    )
    res.redirect('/pacientes')
})

app.delete('/pacientes/:id', async (req, res) => {
    await excluir(
        res,
        'paciente',
        req.params.id,
        '/pacientes',
        'O paciente está vinculado a um plano de tratamento'
    );
})

//Lógica de Planos de Tratamento
app.get('/planos', async (req, res) => {await mostrarPlanos(res, req)})

app.post('/planos', async (req, res) => {
    const {paciente_id, diagnostico, objetivo, qtd_sessoes} = req.body
    if (!paciente_id){
        return mostrarPlanos(res, req, 'É necessário selecionar um paciente')
    }

    await db.query(
        'INSERT INTO plano_tratamento (paciente_id, diagnostico, objetivo, qtd_sessoes) VALUES (?, ?, ?, ?)', [paciente_id, diagnostico, objetivo, qtd_sessoes]
    )
    res.redirect('/planos')
})

app.put('/planos/:id', async (req, res) => {
    const {paciente_id, diagnostico, objetivo, qtd_sessoes} = req.body
    if (!paciente_id){
        return mostrarPlanos(res, req, 'É necessário selecionar um paciente')
    }

    await db.query(
        'UPDATE plano_tratamento SET paciente_id = ?, diagnostico = ?, objetivo = ?, qtd_sessoes = ? WHERE id = ?', [paciente_id, diagnostico, objetivo, qtd_sessoes, req.params.id]
    )
    res.redirect('/planos')
})

app.delete('/planos/:id', async (req, res) => {
    await excluir(
        res,
        'plano_tratamento',
        req.params.id,
        '/planos',
        'O plano já possui agendamentos.'
    );
});

//Lógica de Agendamentos
app.get('/agendamentos', async (req, res) => {
    const [lista] = await db.query('SELECT agendamento.*, plano_tratamento.diagnostico, plano_tratamento.objetivo, paciente.nome AS paciente_nome FROM agendamento JOIN plano_tratamento ON plano_tratamento.id = agendamento.plano_id JOIN paciente on paciente.id = plano_tratamento.paciente_id ORDER BY agendamento.data_agendamento')

    const [planos] = await db.query('SELECT * FROM plano_tratamento')

    const agendamentos = lista.map((a) => ({
        ...a,
        data_br: new Date(a.data_agendamento).toLocaleString('pt-BR'),
        data_input: (a.data_agendamento || '').slice(0,16).replace(' ', 'T')
    }))

    res.send(mostrar('agendamentos', {agendamentos, planos,}))
})

app.post('/agendamentos', async (req, res) => {
    const {
        plano_id,
        data_agendamento
    } = req.body;

    if (!plano_id || !data_agendamento) {
        return res.status(400).send(
            'Plano e data são obrigatórios.'
        );
    }

    const dataMysql =
        data_agendamento.replace('T', ' ');

    await db.query(
        `INSERT INTO agendamento
        (plano_id, data_agendamento)
        VALUES (?, ?)`,
        [plano_id, dataMysql]
    );

    res.redirect('/agendamentos');
});

app.put('/agendamentos/:id', async (req, res) => {
    const dataMysql =
        req.body.data_agendamento.replace('T', ' ');

    await db.query(
        `UPDATE agendamento
         SET data_agendamento = ?
         WHERE id = ?`,
        [dataMysql, req.params.id]
    );

    res.redirect('/agendamentos');
});

app.delete('/agendamentos/:id', async (req, res) => {
    await excluir(
        res,
        'agendamento',
        req.params.id,
        '/agendamentos',
        'O agendamento não pode ser excluído.'
    );
});

const porta = process.env.PORT || 3000
app.listen(porta, () => console.log(`Clínica rodando em http://localhost:${porta}`))