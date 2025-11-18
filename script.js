// ============================================
// PSEUDOMORPH - JUEGO EDUCATIVO DE PROGRAMACIÓN
// ============================================

// Estado del Juego
let boardSize = 3;
let targetPattern = [];
let workBoard = [];
let variables = {};

// Referencias DOM
const targetBoardElement = document.getElementById('target-board');
const workBoardElement = document.getElementById('work-board');
const codeEditor = document.getElementById('code-editor');
const runButton = document.getElementById('run-button');
const checkButton = document.getElementById('check-button');
const resetButton = document.getElementById('reset-button');
const messageArea = document.getElementById('message-area');

// ============================================
// 1. ANALIZADOR LÉXICO (LEXER)
// ============================================

class Token {
    constructor(type, value, line, column) {
        this.type = type;
        this.value = value;
        this.line = line;
        this.column = column;
    }
}

class Lexer {
    constructor(input) {
        this.input = input;
        this.position = 0;
        this.line = 1;
        this.column = 1;
        this.tokens = [];
    }

    // Definición de palabras clave y colores
    static KEYWORDS = {
        'tablero': 'PALABRA_CLAVE_CONFIG',
        'PintarTablero': 'PALABRA_CLAVE_FUNCION',
        'PintarColumna': 'PALABRA_CLAVE_FUNCION',
        'PintarFila': 'PALABRA_CLAVE_FUNCION',
        'PintarCelda': 'PALABRA_CLAVE_FUNCION',
        'if': 'PALABRA_CLAVE_CONTROL',
        'else': 'PALABRA_CLAVE_CONTROL',
        'for': 'PALABRA_CLAVE_CONTROL',
        'while': 'PALABRA_CLAVE_CONTROL'
    };

    static COLORS = ['ROJO', 'AZUL', 'VERDE', 'NEGRO', 'BLANCO'];

    currentChar() {
        return this.input[this.position];
    }

    peek(offset = 1) {
        return this.input[this.position + offset];
    }

    advance() {
        if (this.currentChar() === '\n') {
            this.line++;
            this.column = 1;
        } else {
            this.column++;
        }
        this.position++;
    }

    skipWhitespace() {
        while (this.position < this.input.length && /\s/.test(this.currentChar())) {
            this.advance();
        }
    }

    skipComment() {
        if (this.currentChar() === '/' && this.peek() === '/') {
            while (this.position < this.input.length && this.currentChar() !== '\n') {
                this.advance();
            }
        }
    }

    readNumber() {
        let num = '';
        while (this.position < this.input.length && /[0-9]/.test(this.currentChar())) {
            num += this.currentChar();
            this.advance();
        }
        return num;
    }

    readIdentifier() {
        let identifier = '';
        while (this.position < this.input.length && /[a-zA-Z0-9_]/.test(this.currentChar())) {
            identifier += this.currentChar();
            this.advance();
        }
        return identifier;
    }

    tokenize() {
        while (this.position < this.input.length) {
            this.skipWhitespace();
            
            if (this.position >= this.input.length) break;

            this.skipComment();
            if (this.currentChar() === '/' && this.peek() === '/') continue;

            const char = this.currentChar();
            const line = this.line;
            const column = this.column;

            // Números
            if (/[0-9]/.test(char)) {
                const num = this.readNumber();
                this.tokens.push(new Token('LITERAL_NUMERICO', parseInt(num), line, column));
                continue;
            }

            // Identificadores, palabras clave y colores
            if (/[a-zA-Z_]/.test(char)) {
                const identifier = this.readIdentifier();
                
                // Verificar si es palabra clave
                if (Lexer.KEYWORDS[identifier]) {
                    this.tokens.push(new Token(Lexer.KEYWORDS[identifier], identifier, line, column));
                }
                // Verificar si es color
                else if (Lexer.COLORS.includes(identifier)) {
                    this.tokens.push(new Token('LITERAL_COLOR', identifier, line, column));
                }
                // Es una variable
                else {
                    this.tokens.push(new Token('VARIABLE', identifier, line, column));
                }
                continue;
            }

            // Operadores y delimitadores
            switch (char) {
                case '=':
                    this.tokens.push(new Token('OPERADOR_ASIGNACION', '=', line, column));
                    this.advance();
                    break;
                case '(':
                    this.tokens.push(new Token('DELIMITADOR', '(', line, column));
                    this.advance();
                    break;
                case ')':
                    this.tokens.push(new Token('DELIMITADOR', ')', line, column));
                    this.advance();
                    break;
                case '{':
                    this.tokens.push(new Token('DELIMITADOR', '{', line, column));
                    this.advance();
                    break;
                case '}':
                    this.tokens.push(new Token('DELIMITADOR', '}', line, column));
                    this.advance();
                    break;
                case ',':
                    this.tokens.push(new Token('SEPARADOR_ARGUMENTO', ',', line, column));
                    this.advance();
                    break;
                case ';':
                    this.tokens.push(new Token('FIN_SENTENCIA', ';', line, column));
                    this.advance();
                    break;
                default:
                    throw new Error(`Carácter no reconocido: '${char}' en línea ${line}, columna ${column}`);
            }
        }

        return this.tokens;
    }
}

// ============================================
// 2. ANALIZADOR SINTÁCTICO (PARSER)
// ============================================

class Parser {
    constructor(tokens) {
        this.tokens = tokens;
        this.position = 0;
    }

    currentToken() {
        return this.tokens[this.position];
    }

    peek(offset = 1) {
        return this.tokens[this.position + offset];
    }

    advance() {
        this.position++;
    }

    expect(type, value = null) {
        const token = this.currentToken();
        if (!token) {
            throw new Error(`Se esperaba ${type} pero se llegó al final del archivo`);
        }
        if (token.type !== type) {
            throw new Error(`Error de sintaxis en línea ${token.line}: Se esperaba ${type} pero se encontró ${token.type}`);
        }
        if (value !== null && token.value !== value) {
            throw new Error(`Error de sintaxis en línea ${token.line}: Se esperaba '${value}' pero se encontró '${token.value}'`);
        }
        this.advance();
        return token;
    }

    parse() {
        while (this.position < this.tokens.length) {
            this.parseStatement();
        }
    }

    parseStatement() {
        const token = this.currentToken();
        
        if (!token) return;

        // Configuración del tablero
        if (token.type === 'PALABRA_CLAVE_CONFIG' && token.value === 'tablero') {
            this.parseTableroConfig();
        }
        // Asignación de variable
        else if (token.type === 'VARIABLE') {
            this.parseAssignment();
        }
        // Llamada a función
        else if (token.type === 'PALABRA_CLAVE_FUNCION') {
            this.parseFunctionCall();
        }
        // Estructura de control while
        else if (token.type === 'PALABRA_CLAVE_CONTROL' && token.value === 'while') {
            this.parseWhile();
        }
        else {
            throw new Error(`Sentencia no reconocida en línea ${token.line}: ${token.value}`);
        }
    }

    parseTableroConfig() {
        this.expect('PALABRA_CLAVE_CONFIG', 'tablero');
        this.expect('DELIMITADOR', '(');
        const sizeToken = this.expect('LITERAL_NUMERICO');
        this.expect('DELIMITADOR', ')');
        this.expect('FIN_SENTENCIA', ';');

        const size = sizeToken.value;
        if (size < 2 || size > 10) {
            throw new Error(`Tamaño de tablero inválido: ${size}. Debe estar entre 2 y 10`);
        }

        boardSize = size;
        initializeBoards(size);
    }

    parseAssignment() {
        const varToken = this.expect('VARIABLE');
        this.expect('OPERADOR_ASIGNACION', '=');
        const value = this.parseExpression();
        this.expect('FIN_SENTENCIA', ';');

        variables[varToken.value] = value;
    }

    parseFunctionCall() {
        const funcToken = this.expect('PALABRA_CLAVE_FUNCION');
        this.expect('DELIMITADOR', '(');
        
        const args = [];
        
        // Leer argumentos
        if (this.currentToken() && this.currentToken().value !== ')') {
            args.push(this.parseExpression());
            
            while (this.currentToken() && this.currentToken().type === 'SEPARADOR_ARGUMENTO') {
                this.expect('SEPARADOR_ARGUMENTO', ',');
                args.push(this.parseExpression());
            }
        }
        
        this.expect('DELIMITADOR', ')');
        this.expect('FIN_SENTENCIA', ';');

        // Ejecutar función
        this.executeFunction(funcToken.value, args);
    }

    parseWhile() {
        this.expect('PALABRA_CLAVE_CONTROL', 'while');
        this.expect('DELIMITADOR', '(');
        
        const conditionStart = this.position;
        const condition = this.parseExpression();
        const conditionEnd = this.position;
        
        this.expect('DELIMITADOR', ')');
        this.expect('DELIMITADOR', '{');
        
        const bodyStart = this.position;
        let braceCount = 1;
        let bodyTokens = [];
        
        while (braceCount > 0 && this.position < this.tokens.length) {
            const token = this.currentToken();
            if (token.value === '{') braceCount++;
            if (token.value === '}') braceCount--;
            
            if (braceCount > 0) {
                bodyTokens.push(token);
            }
            this.advance();
        }
        
        // Ejecutar bucle (limitado a 1000 iteraciones por seguridad)
        let iterations = 0;
        const MAX_ITERATIONS = 1000;
        
        while (iterations < MAX_ITERATIONS) {
            // Evaluar condición (simplificado)
            if (typeof condition === 'number' && condition <= 0) break;
            if (typeof condition === 'string' && condition === 'BLANCO') break;
            
            // Ejecutar cuerpo
            const bodyParser = new Parser(bodyTokens);
            bodyParser.parse();
            
            iterations++;
            if (iterations >= MAX_ITERATIONS) {
                throw new Error('Bucle while excedió el límite de iteraciones (1000)');
            }
        }
    }

    parseExpression() {
        const token = this.currentToken();
        
        if (!token) {
            throw new Error('Se esperaba una expresión');
        }

        if (token.type === 'LITERAL_COLOR') {
            this.advance();
            return token.value;
        }
        else if (token.type === 'LITERAL_NUMERICO') {
            this.advance();
            return token.value;
        }
        else if (token.type === 'VARIABLE') {
            this.advance();
            if (variables.hasOwnProperty(token.value)) {
                return variables[token.value];
            }
            throw new Error(`Variable no definida: ${token.value} en línea ${token.line}`);
        }
        
        throw new Error(`Expresión inválida en línea ${token.line}: ${token.value}`);
    }

    executeFunction(funcName, args) {
        switch (funcName) {
            case 'PintarTablero':
                if (args.length !== 1) {
                    throw new Error(`PintarTablero requiere 1 argumento (color), se proporcionaron ${args.length}`);
                }
                paintBoard(args[0]);
                break;
                
            case 'PintarFila':
                if (args.length !== 2) {
                    throw new Error(`PintarFila requiere 2 argumentos (fila, color), se proporcionaron ${args.length}`);
                }
                paintRow(args[0], args[1]);
                break;
                
            case 'PintarColumna':
                if (args.length !== 2) {
                    throw new Error(`PintarColumna requiere 2 argumentos (columna, color), se proporcionaron ${args.length}`);
                }
                paintColumn(args[0], args[1]);
                break;
                
            case 'PintarCelda':
                if (args.length !== 3) {
                    throw new Error(`PintarCelda requiere 3 argumentos (fila, columna, color), se proporcionaron ${args.length}`);
                }
                paintCell(args[0], args[1], args[2]);
                break;
                
            default:
                throw new Error(`Función desconocida: ${funcName}`);
        }
    }
}

// ============================================
// 3. FUNCIONES DE PINTADO
// ============================================

function paintBoard(color) {
    validateColor(color);
    for (let i = 0; i < boardSize; i++) {
        for (let j = 0; j < boardSize; j++) {
            workBoard[i][j] = color;
        }
    }
    renderWorkBoard();
}

function paintRow(row, color) {
    validateColor(color);
    if (row < 0 || row >= boardSize) {
        throw new Error(`Índice de fila fuera de rango: ${row}. Debe estar entre 0 y ${boardSize - 1}`);
    }
    for (let j = 0; j < boardSize; j++) {
        workBoard[row][j] = color;
    }
    renderWorkBoard();
}

function paintColumn(col, color) {
    validateColor(color);
    if (col < 0 || col >= boardSize) {
        throw new Error(`Índice de columna fuera de rango: ${col}. Debe estar entre 0 y ${boardSize - 1}`);
    }
    for (let i = 0; i < boardSize; i++) {
        workBoard[i][col] = color;
    }
    renderWorkBoard();
}

function paintCell(row, col, color) {
    validateColor(color);
    if (row < 0 || row >= boardSize) {
        throw new Error(`Índice de fila fuera de rango: ${row}. Debe estar entre 0 y ${boardSize - 1}`);
    }
    if (col < 0 || col >= boardSize) {
        throw new Error(`Índice de columna fuera de rango: ${col}. Debe estar entre 0 y ${boardSize - 1}`);
    }
    workBoard[row][col] = color;
    renderWorkBoard();
}

function validateColor(color) {
    if (!Lexer.COLORS.includes(color)) {
        throw new Error(`Color inválido: ${color}. Colores válidos: ${Lexer.COLORS.join(', ')}`);
    }
}

// ============================================
// 4. GESTIÓN DE TABLEROS
// ============================================

function initializeBoards(size) {
    boardSize = size;
    
    // Inicializar matrices
    targetPattern = Array(size).fill(null).map(() => Array(size).fill('BLANCO'));
    workBoard = Array(size).fill(null).map(() => Array(size).fill('BLANCO'));
    
    // Crear patrón objetivo (Nivel 1: celda central en rojo)
    const center = Math.floor(size / 2);
    targetPattern[center][center] = 'ROJO';
    
    // Renderizar ambos tableros
    renderBoard(targetBoardElement, targetPattern);
    renderBoard(workBoardElement, workBoard);
}

function renderBoard(element, board) {
    element.style.gridTemplateColumns = `repeat(${boardSize}, var(--cell-size))`;
    element.innerHTML = '';
    
    for (let i = 0; i < boardSize; i++) {
        for (let j = 0; j < boardSize; j++) {
            const cell = document.createElement('div');
            cell.className = `cell ${board[i][j]}`;
            cell.dataset.row = i;
            cell.dataset.col = j;
            element.appendChild(cell);
        }
    }
}

function renderWorkBoard() {
    renderBoard(workBoardElement, workBoard);
}

function clearWorkBoard() {
    workBoard = Array(boardSize).fill(null).map(() => Array(boardSize).fill('BLANCO'));
    renderWorkBoard();
}

function checkPattern() {
    for (let i = 0; i < boardSize; i++) {
        for (let j = 0; j < boardSize; j++) {
            if (workBoard[i][j] !== targetPattern[i][j]) {
                return false;
            }
        }
    }
    return true;
}

// ============================================
// 5. INTERFAZ Y MENSAJES
// ============================================

function showMessage(message, type = 'info') {
    messageArea.className = `message-area ${type}`;
    
    let icon = '💬';
    let className = 'info-text';
    
    if (type === 'error') {
        icon = '❌';
        className = 'error-text';
    } else if (type === 'success') {
        icon = '✅';
        className = 'success-text';
    }
    
    messageArea.innerHTML = `<div class="${className}">${icon} ${message}</div>`;
}

function clearMessages() {
    messageArea.className = 'message-area';
    messageArea.innerHTML = '';
}

// ============================================
// 6. EVENT LISTENERS
// ============================================

runButton.addEventListener('click', () => {
    clearMessages();
    clearWorkBoard();
    variables = {}; // Resetear variables
    
    const code = codeEditor.value.trim();
    
    if (!code) {
        showMessage('Por favor, escribe algo de código primero.', 'error');
        return;
    }
    
    try {
        // Análisis léxico
        const lexer = new Lexer(code);
        const tokens = lexer.tokenize();
        
        // Análisis sintáctico y ejecución
        const parser = new Parser(tokens);
        parser.parse();
        
        showMessage('✨ Código ejecutado correctamente. Ahora presiona "Comprobar" para verificar tu solución.', 'success');
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
        console.error(error);
    }
});

checkButton.addEventListener('click', () => {
    if (checkPattern()) {
        showMessage('🎉 ¡Felicidades! ¡Patrón completado! Has resuelto el nivel correctamente.', 'success');
        
        // Animación de éxito
        const cells = workBoardElement.querySelectorAll('.cell');
        cells.forEach((cell, index) => {
            setTimeout(() => {
                cell.classList.add('matched');
            }, index * 50);
        });
    } else {
        showMessage('❌ Sigue intentando. El patrón no coincide con el objetivo.', 'error');
    }
});

resetButton.addEventListener('click', () => {
    clearWorkBoard();
    clearMessages();
    variables = {};
    showMessage('🔄 Tablero reiniciado. ¡Intenta nuevamente!', 'info');
});

// ============================================
// 7. INICIALIZACIÓN
// ============================================

// Inicializar el juego con el patrón del Nivel 1
initializeBoards(3);

// Código de ejemplo en el editor
codeEditor.value = `// Nivel 1: Pinta la celda central de rojo
tablero(3);
miColor = ROJO;
PintarCelda(1, 1, miColor);`;

showMessage('👋 ¡Bienvenido a Pseudomorph! Presiona "Ejecutar" para probar tu código.', 'info');
