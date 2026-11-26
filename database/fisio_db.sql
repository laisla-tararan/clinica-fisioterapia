CREATE DATABASE fisio_db;
USE fisio_db;

CREATE TABLE paciente (
    id INT PRIMARY KEY NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    cpf VARCHAR(255) NOT NULL,
    telefone VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE plano_tratamento (
    id INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    paciente_id INT NOT NULL,
    diagnostico VARCHAR(150) NOT NULL,
    objetivo VARCHAR(150) NOT NULL,
    qtd_sessoes INT NOT NULL,

    FOREIGN KEY (paciente_id) REFERENCES paciente(id)
);

CREATE TABLE agendamento (
    id INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    plano_id INT NOT NULL,
    data_agendamento DATETIME NOT NULL,

    FOREIGN KEY (plano_id) REFERENCES plano_tratamento(id)
);

CREATE TABLE usuario (
    id INT PRIMARY KEY NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(255) NOT NULL
);

INSERT INTO usuario (nome, email, senha) VALUES 
('Administrador', 'admin@fisio.com', '$2b$10$kK1CLY53lgnkb3L4AUgPz.UOwZYn.ftL2rbwobi/PntIOlHQJRJi6'), 
('Fisioterapeuta Ana', 'ana@fisio.com', '$2b$10$kK1CLY53lgnkb3L4AUgPz.UOwZYn.ftL2rbwobi/PntIOlHQJRJi6'), 
('Fisioterapeuta Bruno', 'bruno@fisio.com', '$2b$10$kK1CLY53lgnkb3L4AUgPz.UOwZYn.ftL2rbwobi/PntIOlHQJRJi6');

INSERT INTO paciente (nome, cpf, telefone, email) VALUES 
('João Silva', 'b9332f3140efaf757e4d684975ef3365', '(11) 98765-4321', 'joao.silva@email.com'),
('Maria Oliveira', 'be4f639df4cd927594a5e3084b540dc1', '(21) 91234-5678', 'maria.oliveira@email.com'), 
('Carlos Santos', '65eea67226931d6bc95e431330183923', '(31) 99876-5432', 'carlos.santos@email.com');

INSERT INTO plano_tratamento (paciente_id, diagnostico, objetivo, qtd_sessoes) VALUES 
(1, 'Lesão no ombro', 'Recuperar mobilidade', 10), 
(2, 'Dor lombar crônica', 'Reduzir dor e melhorar postura', 15), 
(3, 'Entorse de tornozelo', 'Fortalecer tornozelo e prevenir novas lesões', 8);

INSERT INTO agendamento (plano_id, data_agendamento) VALUES 
(1, '2024-06-03 10:00:00'), 
(2, '2024-06-02 14:00:00'), 
(3, '2024-06-05 09:00:00');