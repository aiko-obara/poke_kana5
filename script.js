const BASE_URL = 'https://pokeapi.co/api/v2/';

// 一覧表示用の変数
let currentOffset = 0;
let currentLimit = 50;
let allPokemonList = [];
let filteredPokemonList = [];
let isLoading = false;

// 世代ごとの範囲
const GENERATION_RANGES = {
    '1': { start: 1, end: 151 },
    '2': { start: 152, end: 251 },
    '3': { start: 252, end: 386 },
    '4': { start: 387, end: 493 },
    '5': { start: 494, end: 649 },
    '6': { start: 650, end: 721 },
    '7': { start: 722, end: 809 },
    '8': { start: 810, end: 905 }
};

// タイプの日本語名マッピング
const TYPE_NAMES_JA = {
    'normal': 'ノーマル',
    'fire': 'ほのお',
    'water': 'みず',
    'electric': 'でんき',
    'grass': 'くさ',
    'ice': 'こおり',
    'fighting': 'かくとう',
    'poison': 'どく',
    'ground': 'じめん',
    'flying': 'ひこう',
    'psychic': 'エスパー',
    'bug': 'むし',
    'rock': 'いわ',
    'ghost': 'ゴースト',
    'dragon': 'ドラゴン',
    'dark': 'あく',
    'steel': 'はがね',
    'fairy': 'フェアリー'
};

// タイプの色
const TYPE_COLORS = {
    'normal': '#A8A878',
    'fire': '#F08030',
    'water': '#6890F0',
    'electric': '#F8D030',
    'grass': '#78C850',
    'ice': '#98D8D8',
    'fighting': '#C03028',
    'poison': '#A040A0',
    'ground': '#E0C068',
    'flying': '#A890F0',
    'psychic': '#F85888',
    'bug': '#A8B820',
    'rock': '#B8A038',
    'ghost': '#705898',
    'dragon': '#7038F8',
    'dark': '#705848',
    'steel': '#B8B8D0',
    'fairy': '#EE99AC'
};

// クイック検索
function quickSearch(name) {
    document.getElementById('pokemon-search').value = name;
    searchPokemon();
}

// ポケモン検索
async function searchPokemon() {
    const searchInput = document.getElementById('pokemon-search').value.trim().toLowerCase();
    if (!searchInput) {
        alert('ポケモン名または図鑑番号を入力してください');
        return;
    }

    const displayElement = document.getElementById('pokedex-display');
    displayElement.innerHTML = '<div class="loading">読み込み中...</div>';

    try {
        // Pokemon APIとSpecies APIの両方を取得
        const pokemonResponse = await fetch(`${BASE_URL}pokemon/${searchInput}`);
        if (!pokemonResponse.ok) {
            throw new Error('ポケモンが見つかりませんでした');
        }
        const pokemonData = await pokemonResponse.json();

        const speciesResponse = await fetch(pokemonData.species.url);
        const speciesData = await speciesResponse.json();

        // 進化チェーン情報を取得
        let evolutionChain = null;
        if (speciesData.evolution_chain) {
            const evolutionResponse = await fetch(speciesData.evolution_chain.url);
            const evolutionData = await evolutionResponse.json();
            evolutionChain = await parseEvolutionChain(evolutionData.chain);
        }

        // 日本語情報を取得
        const japaneseData = extractJapaneseData(pokemonData, speciesData);
        japaneseData.evolutionChain = evolutionChain;

        // 図鑑表示
        displayPokedexEntry(japaneseData);
    } catch (error) {
        displayElement.innerHTML = `<div class="error-message">エラー: ${error.message}</div>`;
    }
}

// 日本語データを抽出
function extractJapaneseData(pokemon, species) {
    // 日本語の名前を取得
    const japaneseName = species.names.find(name => name.language.name === 'ja')?.name || pokemon.name;

    // 日本語の説明文を取得
    const japaneseFlavorText = species.flavor_text_entries
        .filter(entry => entry.language.name === 'ja')
        .map(entry => entry.flavor_text.replace(/\n|\f/g, ' '))
        .find(text => text) || '説明文がありません';

    // 日本語の分類を取得
    const japaneseGenus = species.genera.find(genus => genus.language.name === 'ja')?.genus || '不明';

    // タイプを日本語に変換
    const types = pokemon.types.map(type => ({
        english: type.type.name,
        japanese: TYPE_NAMES_JA[type.type.name] || type.type.name,
        color: TYPE_COLORS[type.type.name] || '#777'
    }));

    // 特性を取得（後で日本語名を取得）
    const abilities = pokemon.abilities.map(ability => ({
        name: ability.ability.name,
        url: ability.ability.url,
        isHidden: ability.is_hidden
    }));

    return {
        id: pokemon.id,
        name: japaneseName,
        englishName: pokemon.name,
        genus: japaneseGenus,
        description: japaneseFlavorText,
        types: types,
        height: pokemon.height / 10, // デシメートルからメートルへ
        weight: pokemon.weight / 10, // ヘクトグラムからキログラムへ
        abilities: abilities,
        stats: pokemon.stats.map(stat => ({
            name: getStatNameJa(stat.stat.name),
            value: stat.base_stat
        })),
        sprites: pokemon.sprites,
        cries: pokemon.cries // 鳴き声のURL
    };
}

// ステータス名を日本語に変換
function getStatNameJa(statName) {
    const statNames = {
        'hp': 'HP',
        'attack': 'こうげき',
        'defense': 'ぼうぎょ',
        'special-attack': 'とくこう',
        'special-defense': 'とくぼう',
        'speed': 'すばやさ'
    };
    return statNames[statName] || statName;
}

// カタカナをひらがなに変換
function katakanaToHiragana(str) {
    return str.replace(/[\u30A1-\u30F6]/g, function(match) {
        const chr = match.charCodeAt(0) - 0x60;
        return String.fromCharCode(chr);
    });
}

// ルビ付きの名前を生成
function createRubyName(katakanaName) {
    const hiraganaName = katakanaToHiragana(katakanaName);
    return `<ruby>${katakanaName}<rt>${hiraganaName}</rt></ruby>`;
}

// 進化チェーンを解析
async function parseEvolutionChain(chain) {
    const evolutionList = [];

    async function traverseChain(currentChain) {
        // 現在のポケモンの種族情報を取得
        const speciesId = currentChain.species.url.split('/').filter(Boolean).pop();

        try {
            const speciesResponse = await fetch(currentChain.species.url);
            const speciesData = await speciesResponse.json();

            // 日本語名を取得
            const japaneseName = speciesData.names.find(name => name.language.name === 'ja')?.name || currentChain.species.name;

            // ポケモンデータを取得して画像URLを取得
            const pokemonResponse = await fetch(`${BASE_URL}pokemon/${speciesId}`);
            const pokemonData = await pokemonResponse.json();

            const imageUrl = pokemonData.sprites.other['official-artwork']?.front_default ||
                           pokemonData.sprites.front_default;

            evolutionList.push({
                id: speciesId,
                name: japaneseName,
                englishName: currentChain.species.name,
                imageUrl: imageUrl
            });
        } catch (error) {
            console.error('Error fetching evolution data:', error);
        }

        // 次の進化があれば再帰的に処理
        if (currentChain.evolves_to && currentChain.evolves_to.length > 0) {
            for (const evolution of currentChain.evolves_to) {
                await traverseChain(evolution);
            }
        }
    }

    await traverseChain(chain);
    return evolutionList;
}

// 図鑑エントリーを表示
async function displayPokedexEntry(data) {
    // 特性の日本語名を取得
    const abilitiesJa = await Promise.all(
        data.abilities.map(async ability => {
            try {
                const response = await fetch(ability.url);
                const abilityData = await response.json();
                const jaName = abilityData.names.find(name => name.language.name === 'ja')?.name || ability.name;
                return {
                    name: jaName,
                    isHidden: ability.isHidden
                };
            } catch {
                return {
                    name: ability.name,
                    isHidden: ability.isHidden
                };
            }
        })
    );

    const officialArtwork = data.sprites.other['official-artwork']?.front_default ||
                           data.sprites.front_default;

    const displayElement = document.getElementById('pokedex-display');
    displayElement.innerHTML = `
        <div class="pokedex-entry">
            <div class="entry-header">
                <div class="pokemon-id">No. ${String(data.id).padStart(4, '0')}</div>
                <div class="pokemon-name-container">
                    <h2 class="pokemon-name">${createRubyName(data.name)}</h2>
                    ${data.cries && data.cries.latest ? `
                        <button onclick="playPokemonCry('${data.cries.latest}')" class="cry-btn" title="鳴き声を聞く">
                            🔊
                        </button>
                    ` : ''}
                </div>
                <div class="pokemon-genus">${data.genus}</div>
            </div>

            <div class="entry-content">
                <div class="pokemon-image-section">
                    <img src="${officialArtwork}" alt="${data.name}" class="pokemon-main-image">
                    <div class="sprite-gallery">
                        ${data.sprites.front_default ? `<img src="${data.sprites.front_default}" alt="正面">` : ''}
                        ${data.sprites.back_default ? `<img src="${data.sprites.back_default}" alt="背面">` : ''}
                        ${data.sprites.front_shiny ? `<img src="${data.sprites.front_shiny}" alt="色違い正面">` : ''}
                        ${data.sprites.back_shiny ? `<img src="${data.sprites.back_shiny}" alt="色違い背面">` : ''}
                    </div>
                </div>

                <div class="pokemon-info">
                    <div class="info-section">
                        <h3>タイプ</h3>
                        <div class="type-badges">
                            ${data.types.map(type => `
                                <span class="type-badge" style="background-color: ${type.color}">
                                    ${type.japanese}
                                </span>
                            `).join('')}
                        </div>
                    </div>

                    <div class="info-section">
                        <h3>説明</h3>
                        <p class="description-text">${data.description}</p>
                    </div>

                    <div class="info-section">
                        <h3>基本情報</h3>
                        <div class="basic-info">
                            <div class="info-row">
                                <span class="info-label">高さ</span>
                                <span class="info-value">${data.height} m</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">重さ</span>
                                <span class="info-value">${data.weight} kg</span>
                            </div>
                        </div>
                    </div>

                    <div class="info-section">
                        <h3>特性</h3>
                        <div class="abilities-list">
                            ${abilitiesJa.map(ability => `
                                <span class="ability-badge ${ability.isHidden ? 'hidden-ability' : ''}">
                                    ${ability.name}${ability.isHidden ? ' (隠れ特性)' : ''}
                                </span>
                            `).join('')}
                        </div>
                    </div>

                    <div class="info-section">
                        <h3>種族値</h3>
                        <div class="stats-container">
                            ${data.stats.map(stat => `
                                <div class="stat-row">
                                    <span class="stat-name">${stat.name}</span>
                                    <div class="stat-bar-container">
                                        <div class="stat-bar" style="width: ${(stat.value / 255) * 100}%"></div>
                                    </div>
                                    <span class="stat-value">${stat.value}</span>
                                </div>
                            `).join('')}
                            <div class="stat-row total">
                                <span class="stat-name">合計</span>
                                <div class="stat-bar-container"></div>
                                <span class="stat-value">${data.stats.reduce((sum, stat) => sum + stat.value, 0)}</span>
                            </div>
                        </div>
                    </div>

                    ${data.evolutionChain && data.evolutionChain.length > 1 ? `
                    <div class="info-section">
                        <h3>進化</h3>
                        <div class="evolution-chain">
                            ${data.evolutionChain.map((evo, index) => `
                                <div class="evolution-item">
                                    <div class="evolution-pokemon ${evo.id == data.id ? 'current' : ''}" onclick="quickSearch('${evo.englishName}')">
                                        <img src="${evo.imageUrl}" alt="${evo.name}">
                                        <div class="evolution-name">${createRubyName(evo.name)}</div>
                                        <div class="evolution-id">No. ${String(evo.id).padStart(4, '0')}</div>
                                    </div>
                                    ${index < data.evolutionChain.length - 1 ? '<div class="evolution-arrow">→</div>' : ''}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}

// ひらがな表示切り替え
function toggleRuby() {
    const body = document.body;
    const button = document.getElementById('ruby-toggle-btn');

    if (body.classList.contains('hide-ruby')) {
        body.classList.remove('hide-ruby');
        button.classList.add('active');
        localStorage.setItem('showRuby', 'true');
    } else {
        body.classList.add('hide-ruby');
        button.classList.remove('active');
        localStorage.setItem('showRuby', 'false');
    }
}

// ページ読み込み時にルビ表示設定を復元
function restoreRubySettings() {
    const showRuby = localStorage.getItem('showRuby');
    const body = document.body;
    const button = document.getElementById('ruby-toggle-btn');

    // デフォルトは表示
    if (showRuby === 'false') {
        body.classList.add('hide-ruby');
        button.classList.remove('active');
    } else {
        body.classList.remove('hide-ruby');
        button.classList.add('active');
    }
}

// Enterキー対応
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('pokemon-search');
    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchPokemon();
        }
    });

    // ルビ表示設定を復元
    restoreRubySettings();

    // 森ゲームのデータを復元
    restoreForestGame();

    // タマゴゲームのデータを復元
    restoreEggGame();
});

// ビュー切り替え
function showListView() {
    document.getElementById('list-view').style.display = 'block';
    document.getElementById('search-section').style.display = 'none';
    document.getElementById('pokedex-display').style.display = 'none';
    document.getElementById('games-view').style.display = 'none';
    document.getElementById('quiz-view').style.display = 'none';
    document.getElementById('forest-view').style.display = 'none';
    document.getElementById('egg-view').style.display = 'none';

    document.getElementById('list-view-btn').classList.add('active');
    document.getElementById('search-view-btn').classList.remove('active');
    document.getElementById('games-view-btn').classList.remove('active');

    // 初回読み込み
    if (allPokemonList.length === 0) {
        loadPokemonList();
    }
}

function showSearchView() {
    document.getElementById('list-view').style.display = 'none';
    document.getElementById('search-section').style.display = 'block';
    document.getElementById('pokedex-display').style.display = 'block';
    document.getElementById('games-view').style.display = 'none';
    document.getElementById('quiz-view').style.display = 'none';
    document.getElementById('forest-view').style.display = 'none';
    document.getElementById('egg-view').style.display = 'none';

    document.getElementById('list-view-btn').classList.remove('active');
    document.getElementById('search-view-btn').classList.add('active');
    document.getElementById('games-view-btn').classList.remove('active');
}

function showGamesView() {
    document.getElementById('list-view').style.display = 'none';
    document.getElementById('search-section').style.display = 'none';
    document.getElementById('pokedex-display').style.display = 'none';
    document.getElementById('games-view').style.display = 'block';
    document.getElementById('quiz-view').style.display = 'none';
    document.getElementById('forest-view').style.display = 'none';
    document.getElementById('egg-view').style.display = 'none';

    document.getElementById('list-view-btn').classList.remove('active');
    document.getElementById('search-view-btn').classList.remove('active');
    document.getElementById('games-view-btn').classList.add('active');
}

function showQuizView() {
    document.getElementById('list-view').style.display = 'none';
    document.getElementById('search-section').style.display = 'none';
    document.getElementById('pokedex-display').style.display = 'none';
    document.getElementById('games-view').style.display = 'none';
    document.getElementById('quiz-view').style.display = 'block';
    document.getElementById('forest-view').style.display = 'none';
    document.getElementById('egg-view').style.display = 'none';

    document.getElementById('list-view-btn').classList.remove('active');
    document.getElementById('search-view-btn').classList.remove('active');
    document.getElementById('games-view-btn').classList.add('active');
}

function showForestView() {
    document.getElementById('list-view').style.display = 'none';
    document.getElementById('search-section').style.display = 'none';
    document.getElementById('pokedex-display').style.display = 'none';
    document.getElementById('games-view').style.display = 'none';
    document.getElementById('quiz-view').style.display = 'none';
    document.getElementById('forest-view').style.display = 'block';
    document.getElementById('egg-view').style.display = 'none';

    document.getElementById('list-view-btn').classList.remove('active');
    document.getElementById('search-view-btn').classList.remove('active');
    document.getElementById('games-view-btn').classList.add('active');
}

function showEggView() {
    document.getElementById('list-view').style.display = 'none';
    document.getElementById('search-section').style.display = 'none';
    document.getElementById('pokedex-display').style.display = 'none';
    document.getElementById('games-view').style.display = 'none';
    document.getElementById('quiz-view').style.display = 'none';
    document.getElementById('forest-view').style.display = 'none';
    document.getElementById('egg-view').style.display = 'block';

    document.getElementById('list-view-btn').classList.remove('active');
    document.getElementById('search-view-btn').classList.remove('active');
    document.getElementById('games-view-btn').classList.add('active');
}

// ポケモン一覧を読み込む
async function loadPokemonList() {
    if (isLoading) return;
    isLoading = true;

    const loadStatus = document.getElementById('load-status');
    loadStatus.textContent = '読み込み中...';

    try {
        // 全ポケモンのリストを取得（最初の905匹）
        const response = await fetch(`${BASE_URL}pokemon?limit=905&offset=0`);
        const data = await response.json();

        allPokemonList = data.results.map((pokemon, index) => ({
            id: index + 1,
            name: pokemon.name,
            url: pokemon.url
        }));

        filteredPokemonList = [...allPokemonList];

        loadStatus.textContent = `${allPokemonList.length}匹のポケモンを読み込みました`;

        // 最初の50匹を表示
        currentOffset = 0;
        displayPokemonGrid(true);

    } catch (error) {
        loadStatus.textContent = 'エラーが発生しました';
        console.error('Error loading pokemon list:', error);
    } finally {
        isLoading = false;
    }
}

// ポケモングリッドを表示
async function displayPokemonGrid(clearGrid = false) {
    const grid = document.getElementById('pokemon-grid');
    const loadMoreBtn = document.getElementById('load-more-btn');

    if (clearGrid) {
        grid.innerHTML = '';
        currentOffset = 0;
    }

    const endOffset = Math.min(currentOffset + currentLimit, filteredPokemonList.length);
    const pokemonToDisplay = filteredPokemonList.slice(currentOffset, endOffset);

    // 各ポケモンのカードを作成
    for (const pokemon of pokemonToDisplay) {
        const card = await createPokemonCard(pokemon);
        grid.appendChild(card);
    }

    currentOffset = endOffset;

    // すべて表示したら「さらに読み込む」ボタンを非表示
    if (currentOffset >= filteredPokemonList.length) {
        loadMoreBtn.style.display = 'none';
    } else {
        loadMoreBtn.style.display = 'block';
    }
}

// ポケモンカードを作成
async function createPokemonCard(pokemon) {
    const card = document.createElement('div');
    card.className = 'pokemon-card';
    card.onclick = () => {
        showSearchView();
        document.getElementById('pokemon-search').value = pokemon.id;
        searchPokemon();
    };

    // カードの骨組みを先に表示
    card.innerHTML = `
        <div class="card-loading">
            <div class="card-id">No. ${String(pokemon.id).padStart(4, '0')}</div>
            <div class="card-image-placeholder"></div>
            <div class="card-name">読み込み中...</div>
        </div>
    `;

    // 詳細情報を非同期で取得
    fetchPokemonDetails(pokemon, card);

    return card;
}

// ポケモンの詳細を取得してカードを更新
async function fetchPokemonDetails(pokemon, card) {
    try {
        const response = await fetch(pokemon.url);
        const data = await response.json();

        // 種族情報を取得して日本語名を取得
        const speciesResponse = await fetch(data.species.url);
        const speciesData = await speciesResponse.json();
        const japaneseName = speciesData.names.find(name => name.language.name === 'ja')?.name || pokemon.name;

        // タイプ情報
        const types = data.types.map(type => ({
            english: type.type.name,
            japanese: TYPE_NAMES_JA[type.type.name] || type.type.name,
            color: TYPE_COLORS[type.type.name] || '#777'
        }));

        // 画像URL
        const imageUrl = data.sprites.other['official-artwork']?.front_default ||
                        data.sprites.front_default ||
                        'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/0.png';

        // カードを更新
        card.innerHTML = `
            <div class="card-id">No. ${String(pokemon.id).padStart(4, '0')}</div>
            <div class="card-image">
                <img src="${imageUrl}" alt="${japaneseName}" loading="lazy">
            </div>
            <div class="card-name">${createRubyName(japaneseName)}</div>
            <div class="card-types">
                ${types.map(type => `
                    <span class="card-type-badge" style="background-color: ${type.color}">
                        ${type.japanese}
                    </span>
                `).join('')}
            </div>
        `;
    } catch (error) {
        card.innerHTML = `
            <div class="card-id">No. ${String(pokemon.id).padStart(4, '0')}</div>
            <div class="card-error">読み込みエラー</div>
        `;
        console.error('Error fetching pokemon details:', error);
    }
}

// さらに読み込む
function loadMorePokemon() {
    displayPokemonGrid(false);
}

// 世代でフィルター
function filterByGeneration() {
    const select = document.getElementById('generation-select');
    const generation = select.value;

    if (generation === 'all') {
        filteredPokemonList = [...allPokemonList];
    } else {
        const range = GENERATION_RANGES[generation];
        filteredPokemonList = allPokemonList.filter(pokemon =>
            pokemon.id >= range.start && pokemon.id <= range.end
        );
    }

    // グリッドをクリアして再表示
    displayPokemonGrid(true);
}

// クイズ関連の変数
let quizScore = 0;
let currentQuizPokemon = null;
let quizDifficulty = 'normal';
let quizPokemonPool = [];

// クイズ開始
async function startQuiz() {
    // ポケモンリストがまだ読み込まれていない場合は読み込む
    if (allPokemonList.length === 0) {
        const response = await fetch(`${BASE_URL}pokemon?limit=151&offset=0`);
        const data = await response.json();
        quizPokemonPool = data.results.map((pokemon, index) => ({
            id: index + 1,
            name: pokemon.name,
            url: pokemon.url
        }));
    } else {
        // 第1世代のポケモンのみを使用（子供向けに有名なポケモン）
        quizPokemonPool = allPokemonList.filter(p => p.id <= 151);
    }

    quizScore = 0;
    updateQuizScore();
    nextQuestion();
}

// 次の問題
async function nextQuestion() {
    // ランダムにポケモンを選択
    const randomIndex = Math.floor(Math.random() * quizPokemonPool.length);
    const selectedPokemon = quizPokemonPool[randomIndex];

    try {
        // ポケモンデータを取得
        const pokemonResponse = await fetch(selectedPokemon.url);
        const pokemonData = await pokemonResponse.json();

        // 種族データを取得して日本語名を取得
        const speciesResponse = await fetch(pokemonData.species.url);
        const speciesData = await speciesResponse.json();
        const japaneseName = speciesData.names.find(name => name.language.name === 'ja')?.name || selectedPokemon.name;

        currentQuizPokemon = {
            id: selectedPokemon.id,
            name: japaneseName,
            imageUrl: pokemonData.sprites.other['official-artwork']?.front_default || pokemonData.sprites.front_default
        };

        displayQuestion();
    } catch (error) {
        console.error('Error loading quiz question:', error);
    }
}

// 問題を表示
function displayQuestion() {
    const quizContent = document.getElementById('quiz-content');
    const difficulty = document.getElementById('difficulty-select').value;

    if (difficulty === 'hard') {
        // 難しい：入力モード
        quizContent.innerHTML = `
            <div class="quiz-question">
                <div class="quiz-pokemon-image">
                    <img src="${currentQuizPokemon.imageUrl}" alt="ポケモン">
                </div>
                <p class="quiz-prompt">このポケモンの なまえは？</p>
                <div class="quiz-input-container">
                    <input type="text" id="quiz-answer-input" placeholder="カタカナでこたえてね" class="quiz-input">
                    <button onclick="checkAnswer()" class="quiz-answer-btn">こたえる</button>
                </div>
                <button onclick="skipQuestion()" class="quiz-skip-btn">わからない</button>
            </div>
        `;

        // Enterキーで答える
        document.getElementById('quiz-answer-input').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                checkAnswer();
            }
        });
    } else {
        // 簡単・普通：選択肢モード
        const choices = generateChoices(difficulty);
        quizContent.innerHTML = `
            <div class="quiz-question">
                <div class="quiz-pokemon-image">
                    <img src="${currentQuizPokemon.imageUrl}" alt="ポケモン">
                </div>
                <p class="quiz-prompt">このポケモンの なまえは？</p>
                <div class="quiz-choices">
                    ${choices.map(choice => `
                        <button onclick="selectAnswer('${choice}')" class="quiz-choice-btn">
                            ${choice}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
    }
}

// 選択肢を生成
function generateChoices(difficulty) {
    const numChoices = difficulty === 'easy' ? 3 : 5;
    const choices = [currentQuizPokemon.name];

    // 他のポケモンからランダムに選択肢を追加
    while (choices.length < numChoices) {
        const randomIndex = Math.floor(Math.random() * quizPokemonPool.length);
        const randomPokemon = quizPokemonPool[randomIndex];

        // 重複チェック（実際には種族データを取得する必要があるが、簡略化）
        if (!choices.includes(randomPokemon.name) && randomPokemon.id !== currentQuizPokemon.id) {
            // 簡易的に、IDから推測される名前を使用（本来は非同期で取得すべき）
            choices.push(getRandomPokemonName());
        }
    }

    // シャッフル
    return choices.sort(() => Math.random() - 0.5);
}

// ランダムなポケモン名を取得（簡易版）
function getRandomPokemonName() {
    const commonNames = [
        'ピカチュウ', 'リザードン', 'フシギダネ', 'ゼニガメ', 'イーブイ',
        'カビゴン', 'ミュウ', 'ミュウツー', 'ヤドン', 'コダック',
        'プリン', 'ゲンガー', 'ラプラス', 'ギャラドス', 'カイリュー',
        'ニャース', 'コイキング', 'ピジョット', 'サンダース', 'シャワーズ',
        'ブースター', 'カメックス', 'フシギバナ', 'ピッピ', 'コラッタ'
    ];
    return commonNames[Math.floor(Math.random() * commonNames.length)];
}

// 答えを選択（選択肢モード）
function selectAnswer(answer) {
    checkAnswerResult(answer);
}

// 答えをチェック（入力モード）
function checkAnswer() {
    const input = document.getElementById('quiz-answer-input');
    const answer = input.value.trim();
    checkAnswerResult(answer);
}

// 答えの正誤を判定
function checkAnswerResult(answer) {
    const isCorrect = answer === currentQuizPokemon.name;

    if (isCorrect) {
        quizScore++;
        updateQuizScore();
        showFeedback(true);
    } else {
        quizScore = 0;
        updateQuizScore();
        showFeedback(false);
    }
}

// フィードバックを表示
function showFeedback(isCorrect) {
    const quizContent = document.getElementById('quiz-content');

    if (isCorrect) {
        quizContent.innerHTML = `
            <div class="quiz-feedback correct">
                <div class="feedback-emoji">🎉</div>
                <h3 class="feedback-title">せいかい！</h3>
                <div class="quiz-pokemon-image">
                    <img src="${currentQuizPokemon.imageUrl}" alt="${currentQuizPokemon.name}">
                </div>
                <p class="feedback-name">${currentQuizPokemon.name}</p>
                <p class="feedback-message">すごいね！よくできました！</p>
                <button onclick="nextQuestion()" class="quiz-next-btn">つぎのもんだい</button>
            </div>
        `;
    } else {
        quizContent.innerHTML = `
            <div class="quiz-feedback incorrect">
                <div class="feedback-emoji">😅</div>
                <h3 class="feedback-title">ざんねん...</h3>
                <div class="quiz-pokemon-image">
                    <img src="${currentQuizPokemon.imageUrl}" alt="${currentQuizPokemon.name}">
                </div>
                <p class="feedback-name">こたえは「${currentQuizPokemon.name}」でした</p>
                <p class="feedback-message">つぎは がんばろう！</p>
                <button onclick="nextQuestion()" class="quiz-next-btn">つぎのもんだい</button>
            </div>
        `;
    }
}

// 問題をスキップ
function skipQuestion() {
    quizScore = 0;
    updateQuizScore();
    showFeedback(false);
}

// スコアを更新
function updateQuizScore() {
    document.getElementById('quiz-score').textContent = quizScore;
}

// 難易度変更
function changeDifficulty() {
    quizDifficulty = document.getElementById('difficulty-select').value;
}

// なまえの森ゲーム関連
let forestTargetPokemon = null;
let forestCollectedLetters = [];
let forestCaughtPokemon = [];
let forestLettersOnMap = [];

// 簡単なポケモンリスト（短い名前）
const FOREST_POKEMON_LIST = [
    { id: 25, name: 'ピカチュウ' },
    { id: 133, name: 'イーブイ' },
    { id: 39, name: 'プリン' },
    { id: 52, name: 'ニャース' },
    { id: 54, name: 'コダック' },
    { id: 143, name: 'カビゴン' },
    { id: 79, name: 'ヤドン' },
    { id: 104, name: 'カラカラ' },
    { id: 7, name: 'ゼニガメ' },
    { id: 1, name: 'フシギダネ' }
];

// 森のゲーム開始
async function startForestGame() {
    // 次のターゲットポケモンを選択
    await selectNextForestPokemon();

    // 森のマップを生成
    generateForestMap();

    // 図鑑を復元
    updateForestPokedexCount();
}

// 次のターゲットポケモンを選択
async function selectNextForestPokemon() {
    // まだ捕まえていないポケモンを選択
    const uncaughtPokemon = FOREST_POKEMON_LIST.filter(p =>
        !forestCaughtPokemon.some(caught => caught.id === p.id)
    );

    if (uncaughtPokemon.length === 0) {
        // 全部捕まえた！
        showForestComplete();
        return;
    }

    const randomPokemon = uncaughtPokemon[Math.floor(Math.random() * uncaughtPokemon.length)];

    try {
        // ポケモンデータを取得
        const pokemonResponse = await fetch(`${BASE_URL}pokemon/${randomPokemon.id}`);
        const pokemonData = await pokemonResponse.json();

        forestTargetPokemon = {
            id: randomPokemon.id,
            name: randomPokemon.name,
            imageUrl: pokemonData.sprites.other['official-artwork']?.front_default || pokemonData.sprites.front_default
        };

        // 収集した文字をリセット
        forestCollectedLetters = [];

        // ターゲット表示を更新
        updateTargetDisplay();

    } catch (error) {
        console.error('Error loading target pokemon:', error);
    }
}

// ターゲット表示を更新
function updateTargetDisplay() {
    const targetImage = document.getElementById('target-image');
    const targetNameDisplay = document.getElementById('target-name-display');

    // シルエット表示
    targetImage.innerHTML = `<img src="${forestTargetPokemon.imageUrl}" alt="?" class="pokemon-silhouette">`;

    // 名前のスロットを表示
    const nameChars = forestTargetPokemon.name.split('');
    targetNameDisplay.innerHTML = nameChars.map(char => {
        const collected = forestCollectedLetters.includes(char);
        return `<span class="name-slot ${collected ? 'filled' : ''}">${collected ? char : '？'}</span>`;
    }).join('');

    // 収集した文字の表示を更新
    updateCollectedLettersDisplay();
}

// 収集した文字の表示を更新
function updateCollectedLettersDisplay() {
    const letterSlots = document.getElementById('letter-slots');

    if (forestCollectedLetters.length === 0) {
        letterSlots.innerHTML = '<p class="no-letters">まだ もじが ありません</p>';
    } else {
        letterSlots.innerHTML = forestCollectedLetters.map(letter =>
            `<span class="collected-letter">${letter}</span>`
        ).join('');
    }
}

// 森のマップを生成
function generateForestMap() {
    const forestMap = document.getElementById('forest-map');
    forestMap.innerHTML = '';

    // 必要な文字を取得
    const targetChars = forestTargetPokemon.name.split('');
    const uniqueChars = [...new Set(targetChars)];

    // 既に収集した文字を除外
    const neededChars = uniqueChars.filter(char => !forestCollectedLetters.includes(char));

    // ダミー文字も追加（難易度調整）
    const dummyChars = ['ア', 'カ', 'サ', 'タ', 'ナ', 'ハ', 'マ', 'ヤ', 'ラ', 'ワ'];
    const randomDummies = [];
    for (let i = 0; i < 5; i++) {
        randomDummies.push(dummyChars[Math.floor(Math.random() * dummyChars.length)]);
    }

    // 文字を配置
    forestLettersOnMap = [...neededChars, ...randomDummies];

    // シャッフル
    forestLettersOnMap.sort(() => Math.random() - 0.5);

    // 森の要素を生成
    forestLettersOnMap.forEach((char, index) => {
        const letterElement = document.createElement('div');
        letterElement.className = 'forest-letter';
        letterElement.textContent = char;
        letterElement.style.left = `${Math.random() * 80 + 5}%`;
        letterElement.style.top = `${Math.random() * 70 + 10}%`;
        letterElement.style.animationDelay = `${index * 0.1}s`;

        letterElement.onclick = () => collectForestLetter(char, letterElement);

        forestMap.appendChild(letterElement);
    });

    // 木と石の装飾を追加
    for (let i = 0; i < 8; i++) {
        const decoration = document.createElement('div');
        decoration.className = `forest-decoration ${i % 2 === 0 ? 'tree' : 'rock'}`;
        decoration.textContent = i % 2 === 0 ? '🌳' : '🪨';
        decoration.style.left = `${Math.random() * 90}%`;
        decoration.style.top = `${Math.random() * 80}%`;
        forestMap.appendChild(decoration);
    }
}

// 文字を収集
function collectForestLetter(char, element) {
    const targetChars = forestTargetPokemon.name.split('');

    // この文字が必要かチェック
    if (targetChars.includes(char) && !forestCollectedLetters.includes(char)) {
        // 正しい文字
        forestCollectedLetters.push(char);
        element.classList.add('collected');

        // アニメーション後に削除
        setTimeout(() => {
            element.remove();
        }, 500);

        // 表示を更新
        updateTargetDisplay();

        // 名前が完成したかチェック
        checkForestCompletion();
    } else {
        // 間違った文字
        element.classList.add('wrong');
        setTimeout(() => {
            element.classList.remove('wrong');
        }, 500);
    }
}

// 名前完成チェック
function checkForestCompletion() {
    const targetChars = [...new Set(forestTargetPokemon.name.split(''))];
    const allCollected = targetChars.every(char => forestCollectedLetters.includes(char));

    if (allCollected) {
        // ポケモンゲット！
        catchForestPokemon();
    }
}

// ポケモンをゲット
async function catchForestPokemon() {
    // 捕まえたポケモンリストに追加
    forestCaughtPokemon.push(forestTargetPokemon);

    // 完成アニメーション
    const forestMap = document.getElementById('forest-map');
    forestMap.innerHTML = `
        <div class="pokemon-caught">
            <div class="caught-animation">
                <div class="caught-emoji">🎉</div>
                <h3 class="caught-title">${forestTargetPokemon.name}を ゲット！</h3>
                <img src="${forestTargetPokemon.imageUrl}" alt="${forestTargetPokemon.name}" class="caught-image">
                <p class="caught-message">なかまが ふえたよ！</p>
                <button onclick="continueForestGame()" class="caught-continue-btn">つづける</button>
            </div>
        </div>
    `;

    // 図鑑カウント更新
    updateForestPokedexCount();

    // ローカルストレージに保存
    localStorage.setItem('forestCaughtPokemon', JSON.stringify(forestCaughtPokemon));
}

// ゲーム続行
async function continueForestGame() {
    await selectNextForestPokemon();
    generateForestMap();
}

// 図鑑カウント更新
function updateForestPokedexCount() {
    document.getElementById('caught-pokemon-count').textContent = forestCaughtPokemon.length;
}

// 図鑑トグル
function toggleForestPokedex() {
    const pokedexList = document.getElementById('forest-pokedex-list');

    if (pokedexList.style.display === 'none') {
        // 図鑑を表示
        pokedexList.style.display = 'block';
        displayForestPokedex();
    } else {
        pokedexList.style.display = 'none';
    }
}

// 図鑑を表示
function displayForestPokedex() {
    const pokedexList = document.getElementById('forest-pokedex-list');

    if (forestCaughtPokemon.length === 0) {
        pokedexList.innerHTML = '<p class="no-pokemon">まだ なかまが いません</p>';
        return;
    }

    pokedexList.innerHTML = forestCaughtPokemon.map(pokemon => `
        <div class="pokedex-item">
            <img src="${pokemon.imageUrl}" alt="${pokemon.name}">
            <p class="pokedex-pokemon-name">${pokemon.name}</p>
        </div>
    `).join('');
}

// 全部完成
function showForestComplete() {
    const forestMap = document.getElementById('forest-map');
    forestMap.innerHTML = `
        <div class="forest-complete">
            <div class="complete-emoji">🏆</div>
            <h2>おめでとう！</h2>
            <p>すべての ポケモンを つかまえたよ！</p>
            <button onclick="resetForestGame()" class="reset-btn">さいしょから やる</button>
        </div>
    `;
}

// ゲームリセット
function resetForestGame() {
    forestCaughtPokemon = [];
    localStorage.removeItem('forestCaughtPokemon');
    startForestGame();
}

// ページ読み込み時に森ゲームのデータを復元
function restoreForestGame() {
    const saved = localStorage.getItem('forestCaughtPokemon');
    if (saved) {
        forestCaughtPokemon = JSON.parse(saved);
    }
}

// カタカナ・タマゴゲーム関連
let eggCurrentPokemon = null;
let eggCardOrder = [];
let eggHatchedPokemon = [];
let eggDraggedCard = null;

// タマゴゲーム用のポケモンリスト（簡単な名前から難しい名前まで）
const EGG_POKEMON_LIST = [
    // 簡単（3-4文字）
    { id: 25, name: 'ピカチュウ', difficulty: 'easy' },
    { id: 133, name: 'イーブイ', difficulty: 'easy' },
    { id: 39, name: 'プリン', difficulty: 'easy' },
    { id: 151, name: 'ミュウ', difficulty: 'easy' },
    // 普通（5-6文字）
    { id: 6, name: 'リザードン', difficulty: 'normal' },
    { id: 143, name: 'カビゴン', difficulty: 'normal' },
    { id: 131, name: 'ラプラス', difficulty: 'normal' },
    { id: 94, name: 'ゲンガー', difficulty: 'normal' },
    // 難しい（7文字以上）
    { id: 150, name: 'ミュウツー', difficulty: 'hard' },
    { id: 130, name: 'ギャラドス', difficulty: 'hard' },
    { id: 65, name: 'フーディン', difficulty: 'hard' },
    { id: 149, name: 'カイリュー', difficulty: 'hard' }
];

// タマゴゲーム開始
async function startEggGame() {
    // 次のポケモンを選択（難易度順）
    await selectNextEggPokemon();

    // ゲーム画面を表示
    displayEggGame();
}

// 次のタマゴポケモンを選択
async function selectNextEggPokemon() {
    // 既に孵化させたポケモンを除外
    const unhatched = EGG_POKEMON_LIST.filter(p =>
        !eggHatchedPokemon.some(hatched => hatched.id === p.id)
    );

    if (unhatched.length === 0) {
        // 全部孵化させた！
        showEggComplete();
        return;
    }

    // ランダムに選択（簡単なものから出やすくする）
    const randomPokemon = unhatched[Math.floor(Math.random() * unhatched.length)];

    try {
        // ポケモンデータを取得
        const pokemonResponse = await fetch(`${BASE_URL}pokemon/${randomPokemon.id}`);
        const pokemonData = await pokemonResponse.json();

        eggCurrentPokemon = {
            id: randomPokemon.id,
            name: randomPokemon.name,
            imageUrl: pokemonData.sprites.other['official-artwork']?.front_default || pokemonData.sprites.front_default,
            difficulty: randomPokemon.difficulty
        };

        // カードの順番をリセット
        eggCardOrder = [];

    } catch (error) {
        console.error('Error loading egg pokemon:', error);
    }
}

// タマゴゲーム画面を表示
function displayEggGame() {
    const gameArea = document.getElementById('egg-game-area');

    // 名前をカタカナの配列に分解
    const nameChars = eggCurrentPokemon.name.split('');

    // カードをシャッフル
    const shuffledChars = [...nameChars].sort(() => Math.random() - 0.5);

    gameArea.innerHTML = `
        <div class="egg-game-active">
            <div class="egg-display">
                <div class="egg-icon" id="egg-icon">🥚</div>
                <p class="egg-mystery">？？？のタマゴ</p>
            </div>

            <div class="egg-answer-area">
                <p class="answer-label">カタカナを ならべてね</p>
                <div class="answer-slots" id="answer-slots">
                    ${nameChars.map((char, index) => `
                        <div class="answer-slot" data-index="${index}" ondrop="dropCard(event)" ondragover="allowDrop(event)">
                            <span class="slot-placeholder">？</span>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="egg-cards-area">
                <p class="cards-label">もじカード</p>
                <div class="cards-container" id="cards-container">
                    ${shuffledChars.map((char, index) => `
                        <div class="katakana-card" draggable="true" data-char="${char}" data-card-id="${index}"
                             ondragstart="dragStart(event)" ondragend="dragEnd(event)">
                            ${char}
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="egg-actions">
                <button onclick="checkEggAnswer()" class="egg-check-btn">できた！</button>
                <button onclick="resetEggCards()" class="egg-reset-btn">やりなおす</button>
            </div>
        </div>
    `;
}

// ドラッグ開始
function dragStart(event) {
    eggDraggedCard = event.target;
    event.target.classList.add('dragging');
}

// ドラッグ終了
function dragEnd(event) {
    event.target.classList.remove('dragging');
}

// ドロップを許可
function allowDrop(event) {
    event.preventDefault();
}

// カードをドロップ
function dropCard(event) {
    event.preventDefault();

    if (!eggDraggedCard) return;

    const slot = event.currentTarget;
    const slotIndex = parseInt(slot.dataset.index);

    // 既にカードが配置されている場合は、そのカードを元の位置に戻す
    const existingCard = slot.querySelector('.katakana-card');
    if (existingCard) {
        document.getElementById('cards-container').appendChild(existingCard);
    }

    // 新しいカードを配置
    slot.appendChild(eggDraggedCard);

    // 配置されたカードを記録
    updateEggOrder();

    eggDraggedCard = null;
}

// カードの順番を更新
function updateEggOrder() {
    const slots = document.querySelectorAll('.answer-slot');
    eggCardOrder = Array.from(slots).map(slot => {
        const card = slot.querySelector('.katakana-card');
        return card ? card.dataset.char : null;
    });
}

// 答えをチェック
function checkEggAnswer() {
    updateEggOrder();

    const correctAnswer = eggCurrentPokemon.name.split('');
    const isComplete = eggCardOrder.every((char, index) => char === correctAnswer[index]);

    if (!isComplete) {
        // まだ完成していない
        const allFilled = eggCardOrder.every(char => char !== null);

        if (!allFilled) {
            showEggMessage('まだ もじが たりないよ！', 'warning');
        } else {
            // 全て埋まっているが間違っている
            showEggMessage('ちがうみたい... もういちど！', 'error');
            shakeEgg();
        }
        return;
    }

    // 正解！タマゴを揺らして孵化
    hatchEgg();
}

// メッセージを表示
function showEggMessage(message, type) {
    const gameArea = document.getElementById('egg-game-area');
    const messageDiv = document.createElement('div');
    messageDiv.className = `egg-message ${type}`;
    messageDiv.textContent = message;
    gameArea.appendChild(messageDiv);

    setTimeout(() => {
        messageDiv.remove();
    }, 2000);
}

// タマゴを揺らす（間違った時）
function shakeEgg() {
    const eggIcon = document.getElementById('egg-icon');
    eggIcon.classList.add('shake-wrong');

    setTimeout(() => {
        eggIcon.classList.remove('shake-wrong');
    }, 500);
}

// タマゴを孵化させる
async function hatchEgg() {
    const eggIcon = document.getElementById('egg-icon');

    // タマゴを揺らすアニメーション
    eggIcon.classList.add('shake-hatch');

    // 2秒後に孵化
    setTimeout(() => {
        eggIcon.classList.remove('shake-hatch');
        showHatchedPokemon();
    }, 2000);
}

// 孵化したポケモンを表示
function showHatchedPokemon() {
    // 孵化したリストに追加
    eggHatchedPokemon.push(eggCurrentPokemon);

    const gameArea = document.getElementById('egg-game-area');
    gameArea.innerHTML = `
        <div class="pokemon-hatched">
            <div class="hatched-animation">
                <div class="hatched-emoji">🎉</div>
                <h3 class="hatched-title">${eggCurrentPokemon.name}が うまれた！</h3>
                <img src="${eggCurrentPokemon.imageUrl}" alt="${eggCurrentPokemon.name}" class="hatched-image">
                <p class="hatched-message">おめでとう！ あたらしい なかまだよ！</p>
                <button onclick="continueEggGame()" class="hatched-continue-btn">つぎのタマゴ</button>
            </div>
        </div>
    `;

    // カウント更新
    updateEggCount();

    // ローカルストレージに保存
    localStorage.setItem('eggHatchedPokemon', JSON.stringify(eggHatchedPokemon));
}

// ゲーム続行
async function continueEggGame() {
    await selectNextEggPokemon();

    if (eggCurrentPokemon) {
        displayEggGame();
    }
}

// カードをリセット
function resetEggCards() {
    const cardsContainer = document.getElementById('cards-container');
    const cards = document.querySelectorAll('.katakana-card');

    // 全てのカードを元の場所に戻す
    cards.forEach(card => {
        cardsContainer.appendChild(card);
    });

    eggCardOrder = [];
}

// 孵化カウント更新
function updateEggCount() {
    document.getElementById('hatched-pokemon-count').textContent = eggHatchedPokemon.length;
}

// コレクショントグル
function toggleEggCollection() {
    const collectionList = document.getElementById('egg-collection-list');

    if (collectionList.style.display === 'none') {
        collectionList.style.display = 'block';
        displayEggCollection();
    } else {
        collectionList.style.display = 'none';
    }
}

// コレクションを表示
function displayEggCollection() {
    const collectionList = document.getElementById('egg-collection-list');

    if (eggHatchedPokemon.length === 0) {
        collectionList.innerHTML = '<p class="no-pokemon">まだ うまれて いません</p>';
        return;
    }

    collectionList.innerHTML = eggHatchedPokemon.map(pokemon => `
        <div class="collection-item">
            <img src="${pokemon.imageUrl}" alt="${pokemon.name}">
            <p class="collection-pokemon-name">${pokemon.name}</p>
        </div>
    `).join('');
}

// 全部完成
function showEggComplete() {
    const gameArea = document.getElementById('egg-game-area');
    gameArea.innerHTML = `
        <div class="egg-complete">
            <div class="complete-emoji">🏆</div>
            <h2>おめでとう！</h2>
            <p>すべての ポケモンを うまれさせたよ！</p>
            <button onclick="resetEggGame()" class="reset-btn">さいしょから やる</button>
        </div>
    `;
}

// ゲームリセット
function resetEggGame() {
    eggHatchedPokemon = [];
    localStorage.removeItem('eggHatchedPokemon');
    startEggGame();
}

// ページ読み込み時にタマゴゲームのデータを復元
function restoreEggGame() {
    const saved = localStorage.getItem('eggHatchedPokemon');
    if (saved) {
        eggHatchedPokemon = JSON.parse(saved);
        updateEggCount();
    }
}

// ポケモンの鳴き声を再生
let currentAudio = null;

function playPokemonCry(cryUrl) {
    // 既に再生中の音声があれば停止
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
    }

    // 新しい音声を再生
    currentAudio = new Audio(cryUrl);
    currentAudio.play().catch(error => {
        console.error('音声再生エラー:', error);
    });
}
