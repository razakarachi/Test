document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('wordsGrid');
    const searchInput = document.getElementById('searchInput');
    const noResults = document.getElementById('noResults');
    const totalWordsEl = document.getElementById('totalWords');
    
    // Sort buttons
    const sortFreqBtn = document.getElementById('sortFreqBtn');
    const sortAlphaBtn = document.getElementById('sortAlphaBtn');
    
    const arabicLetters = [
        'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'و', 'ه', 'ي'
    ];
    
    // Helper to get normalized starting Arabic letter (strips diacritics and groups Alif/Yaa/Waw variants)
    function getNormalizedStartLetter(word) {
        if (!word) return '';
        
        // Remove common Arabic diacritics (harakat/tashkeel)
        // \u064B-\u065F: Fatha, Damma, Kasra, Shadda, Sukun etc.
        // \u0670: Superscript Alif
        // \u0671: Alif Wasla (ٱ)
        // \u0640: Tatweel (kashida extension)
        let clean = word.replace(/[\u064B-\u065F\u0670\u0671\u0640]/g, '').trim();
        if (clean.length === 0) return '';
        
        let char = clean[0];
        
        // Map all Alif and Hamza variants to standard Alif (ا)
        if (['أ', 'إ', 'آ', 'ٱ', 'ا', 'ء'].includes(char)) {
            return 'ا';
        }
        // Map Yaa variants to standard Yaa (ي)
        if (['ئ', 'ى', 'ي'].includes(char)) {
            return 'ي';
        }
        // Map Waw variants to standard Waw (و)
        if (char === 'ؤ') {
            return 'و';
        }
        
        return char;
    }
    
    // Pre-process ranks to ensure rank numbers match the absolute frequency order
    const originalRankedWords = [...quranicWords].sort((a, b) => b.frequency - a.frequency);
    originalRankedWords.forEach((word, index) => {
        word.rank = index + 1;
    });
    
    totalWordsEl.textContent = originalRankedWords.length.toLocaleString();
    
    // Caches to group words by starting letter for instant performance
    const wordsByLetterFrequency = { 'All': originalRankedWords };
    const wordsByLetterAlphabetical = { 'All': [...originalRankedWords].sort((a, b) => a.arabic.localeCompare(b.arabic, 'ar')) };
    
    arabicLetters.forEach(letter => {
        wordsByLetterFrequency[letter] = [];
        wordsByLetterAlphabetical[letter] = [];
    });
    
    // Populate frequency-based grouping cache
    originalRankedWords.forEach(word => {
        const letter = getNormalizedStartLetter(word.arabic);
        if (letter && wordsByLetterFrequency[letter]) {
            wordsByLetterFrequency[letter].push(word);
        }
    });
    
    // Populate alphabetical-based grouping cache
    const sortedAlphabetically = [...originalRankedWords].sort((a, b) => a.arabic.localeCompare(b.arabic, 'ar'));
    sortedAlphabetically.forEach(word => {
        const letter = getNormalizedStartLetter(word.arabic);
        if (letter && wordsByLetterAlphabetical[letter]) {
            wordsByLetterAlphabetical[letter].push(word);
        }
    });
    
    // App State
    let currentLetter = 'All';
    let currentPage = 1;
    const itemsPerPage = 48; // Perfect grid division (2, 3, or 4 columns)
    let sortBy = 'frequency'; // 'frequency' or 'alphabetical'
    
    // Filter and sort function based on state
    function getFilteredAndSortedWords() {
        const searchTerm = searchInput.value.toLowerCase().trim();
        const baseList = sortBy === 'frequency' ? wordsByLetterFrequency[currentLetter] : wordsByLetterAlphabetical[currentLetter];
        
        if (!baseList) return [];
        
        if (searchTerm === '') {
            return baseList;
        } else {
            return baseList.filter(word => {
                return word.arabic.includes(searchTerm) || 
                       (word.urdu && word.urdu.includes(searchTerm));
            });
        }
    }
    
    // Render word cards for current page
    function renderCards(wordsToShow) {
        grid.innerHTML = '';
        
        if (wordsToShow.length === 0) {
            noResults.classList.remove('hidden');
            return;
        }
        
        noResults.classList.add('hidden');
        const fragment = document.createDocumentFragment();
        
        wordsToShow.forEach((word, index) => {
            const delay = (index % 20) * 0.02; // Subtle staggered card animation
            const card = document.createElement('div');
            card.className = 'word-card';
            card.style.animationDelay = `${delay}s`;
            
            let cleanUrdu = word.urdu || "ترجمہ دستیاب نہیں";
            
            card.innerHTML = `
                <div class="freq-badge">
                    <i class="fas fa-redo-alt"></i> ${word.frequency.toLocaleString()}
                </div>
                <div class="arabic-word">${word.arabic}</div>
                <div class="card-divider"></div>
                <div class="urdu-meaning">${cleanUrdu}</div>
                <div class="word-rank">#${word.rank.toLocaleString()}</div>
            `;
            
            fragment.appendChild(card);
        });
        
        grid.appendChild(fragment);
    }
    
    // Render pagination controls (top and bottom)
    function renderPagination(totalItems) {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        const paginationContainers = [
            document.getElementById('paginationTop'),
            document.getElementById('paginationBottom')
        ];
        
        paginationContainers.forEach(container => {
            if (!container) return;
            
            if (totalPages <= 1) {
                container.innerHTML = '';
                return;
            }
            
            let html = '';
            
            // Previous button (RTL direction chevron)
            html += `<button class="page-btn prev-btn" ${currentPage === 1 ? 'disabled' : ''} data-page="${currentPage - 1}">
                <i class="fas fa-chevron-right"></i> پچھلا
            </button>`;
            
            // Smart range pagination
            const range = [];
            const delta = 2; // Number of pages to show around current page
            
            for (let i = 1; i <= totalPages; i++) {
                if (i === 1 || i === totalPages || (i >= currentPage - delta && i <= currentPage + delta)) {
                    range.push(i);
                }
            }
            
            let lastPageAdded;
            for (let i of range) {
                if (lastPageAdded) {
                    if (i - lastPageAdded === 2) {
                        html += `<button class="page-btn" data-page="${lastPageAdded + 1}">${lastPageAdded + 1}</button>`;
                    } else if (i - lastPageAdded > 2) {
                        html += `<span class="page-ellipsis">...</span>`;
                    }
                }
                html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
                lastPageAdded = i;
            }
            
            // Next button (RTL direction chevron)
            html += `<button class="page-btn next-btn" ${currentPage === totalPages ? 'disabled' : ''} data-page="${currentPage + 1}">
                اگلا <i class="fas fa-chevron-left"></i>
            </button>`;
            
            const startItem = (currentPage - 1) * itemsPerPage + 1;
            const endItem = Math.min(currentPage * itemsPerPage, totalItems);
            
            const summaryHtml = `
                <div class="page-summary">
                    صفحہ <span>${currentPage}</span> از <span>${totalPages}</span> 
                    (الفاظ: <span>${startItem}</span> تا <span>${endItem}</span> کل <span>${totalItems}</span>)
                </div>
            `;
            
            container.innerHTML = `
                <div class="pagination-controls">
                    ${html}
                </div>
                ${summaryHtml}
            `;
        });
        
        // Add click listeners to page buttons
        document.querySelectorAll('.page-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetPage = parseInt(e.currentTarget.getAttribute('data-page'));
                if (targetPage && targetPage !== currentPage) {
                    currentPage = targetPage;
                    renderCurrentPage(true); // Page change scrolls to top
                }
            });
        });
    }
    
    // Render Alphabet Index Buttons at the top
    function renderAlphabetIndex() {
        const container = document.getElementById('alphabetIndex');
        if (!container) return;
        
        let html = '';
        
        // Render the "All" (تمام) button
        const allCount = originalRankedWords.length;
        html += `
            <button class="letter-btn ${currentLetter === 'All' ? 'active' : ''}" data-letter="All">
                <span class="letter-char" style="font-family: var(--font-urdu); font-size: 1.1rem; font-weight: 500;">تمام</span>
                <span class="letter-count">${allCount}</span>
            </button>
        `;
        
        // Render alphabet buttons
        arabicLetters.forEach(letter => {
            const count = (wordsByLetterFrequency[letter] || []).length;
            const countBadge = `<span class="letter-count">${count}</span>`;
            
            html += `
                <button class="letter-btn ${currentLetter === letter ? 'active' : ''}" data-letter="${letter}" ${count === 0 ? 'disabled' : ''}>
                    <span class="letter-char">${letter}</span>
                    ${countBadge}
                </button>
            `;
        });
        
        container.innerHTML = html;
        
        // Add click listeners for alphabet buttons
        container.querySelectorAll('.letter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const selectedLetter = e.currentTarget.getAttribute('data-letter');
                if (selectedLetter && selectedLetter !== currentLetter) {
                    currentLetter = selectedLetter;
                    currentPage = 1;
                    
                    container.querySelectorAll('.letter-btn').forEach(b => b.classList.remove('active'));
                    e.currentTarget.classList.add('active');
                    
                    renderCurrentPage(true);
                }
            });
        });
    }
    
    // Render cards and pagination based on current state
    function renderCurrentPage(scrollToTop = false) {
        const filteredAndSorted = getFilteredAndSortedWords();
        
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = Math.min(startIndex + itemsPerPage, filteredAndSorted.length);
        const pageWords = filteredAndSorted.slice(startIndex, endIndex);
        
        renderCards(pageWords);
        renderPagination(filteredAndSorted.length);
        
        if (scrollToTop) {
            // Smoothly scroll back to the alphabet filter bar when changing pages
            const wrapper = document.querySelector('.alphabet-wrapper');
            if (wrapper) {
                wrapper.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }
    
    // Sort by Frequency Click Handler
    sortFreqBtn.addEventListener('click', () => {
        if (sortBy !== 'frequency') {
            sortBy = 'frequency';
            sortFreqBtn.classList.add('active');
            sortAlphaBtn.classList.remove('active');
            currentPage = 1;
            renderCurrentPage();
        }
    });
    
    // Sort Alphabetically Click Handler
    sortAlphaBtn.addEventListener('click', () => {
        if (sortBy !== 'alphabetical') {
            sortBy = 'alphabetical';
            sortAlphaBtn.classList.add('active');
            sortFreqBtn.classList.remove('active');
            currentPage = 1;
            renderCurrentPage();
        }
    });
    
    // Debounced search input handler
    let searchTimeout = null;
    searchInput.addEventListener('input', () => {
        if (searchTimeout) {
            clearTimeout(searchTimeout);
        }
        
        searchTimeout = setTimeout(() => {
            currentPage = 1;
            renderCurrentPage();
        }, 150);
    });
    
    // Initialize component rendering
    renderAlphabetIndex();
    renderCurrentPage();
});
