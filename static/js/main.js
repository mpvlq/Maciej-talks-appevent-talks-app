// ==========================================
   // STATE & CONSTANTS
   // ==========================================
   let appState = {
    allReleases: [],
    filteredReleases: [],
    filters: {
        search: '',
        stages: new Set(),
        types: new Set(),
        tags: new Set(),
        dateStart: '',
        dateEnd: ''
    },
    sortOrder: 'date-desc', // 'date-desc', 'date-asc', 'type-asc', 'stage-asc'
    viewMode: 'grid', // 'grid' or 'list'
    theme: 'dark' // 'dark' or 'light'
};

// Map stages to consistent css classes
const STAGE_CLASSES = {
    'GA': 'stage-ga',
    'Beta (Preview)': 'stage-beta',
    'Alpha': 'stage-alpha',
    'Deprecated': 'stage-deprecated',
    'General': 'stage-general'
};

// Debouncer to optimize search performance
function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

// ==========================================
// INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initViewMode();
    initEventListeners();
    fetchReleases();
});

// Theme setup (local storage aware)
function initTheme() {
    const savedTheme = localStorage.getItem('bq-theme') || 'dark';
    setTheme(savedTheme);
}

function setTheme(theme) {
    appState.theme = theme;
    localStorage.setItem('bq-theme', theme);
    
    const body = document.body;
    const themeIcon = document.querySelector('#theme-toggle i');
    
    if (theme === 'light') {
        body.classList.remove('dark-theme');
        body.classList.add('light-theme');
        if (themeIcon) {
            themeIcon.className = 'fa-solid fa-sun';
        }
    } else {
        body.classList.remove('light-theme');
        body.classList.add('dark-theme');
        if (themeIcon) {
            themeIcon.className = 'fa-solid fa-moon';
        }
    }
}

// View mode setup (grid or list)
function initViewMode() {
    const savedView = localStorage.getItem('bq-view-mode') || 'grid';
    setViewMode(savedView);
}

function setViewMode(mode) {
    appState.viewMode = mode;
    localStorage.setItem('bq-view-mode', mode);
    
    const feed = document.getElementById('releases-feed');
    const gridBtn = document.getElementById('view-grid');
    const listBtn = document.getElementById('view-list');
    
    if (mode === 'list') {
        feed.classList.remove('grid-layout');
        feed.classList.add('list-layout');
        gridBtn.classList.remove('active');
        listBtn.classList.add('active');
    } else {
        feed.classList.remove('list-layout');
        feed.classList.add('grid-layout');
        listBtn.classList.remove('active');
        gridBtn.classList.add('active');
    }
}

// ==========================================
// EVENT LISTENERS
// ==========================================
function initEventListeners() {
    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', () => {
        const body = document.body;
        body.classList.add('theme-transition');
        
        const nextTheme = appState.theme === 'dark' ? 'light' : 'dark';
        setTheme(nextTheme);
        
        setTimeout(() => {
            body.classList.remove('theme-transition');
        }, 350);
    });

    // View toggles
    document.getElementById('view-grid').addEventListener('click', () => setViewMode('grid'));
    document.getElementById('view-list').addEventListener('click', () => setViewMode('list'));

    // Global Search (with 150ms debounce)
    const searchInput = document.getElementById('global-search');
    const clearSearchBtn = document.getElementById('clear-search-btn');

    searchInput.addEventListener('input', debounce((e) => {
        appState.filters.search = e.target.value.trim();
        clearSearchBtn.style.display = appState.filters.search ? 'block' : 'none';
        applyFiltersAndRender();
    }, 150));

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        appState.filters.search = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        applyFiltersAndRender();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Pressing '/' focuses the search bar (if not typing in inputs)
        if (e.key === '/' && document.activeElement !== searchInput) {
            e.preventDefault();
            searchInput.focus();
            searchInput.select();
        }
        
        // Escape closes drawer
        if (e.key === 'Escape') {
            closeDrawer();
        }

        // T toggles dark/light theme (if not typing in text field)
        if (e.key.toLowerCase() === 't' && document.activeElement !== searchInput && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
            e.preventDefault();
            const nextTheme = appState.theme === 'dark' ? 'light' : 'dark';
            
            // Add transition class to body during shortcut toggle
            const body = document.body;
            body.classList.add('theme-transition');
            setTheme(nextTheme);
            setTimeout(() => {
                body.classList.remove('theme-transition');
            }, 350);
            
            showToast(`Switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'} mode`, 'info');
        }
    });

    // Sorting
    document.getElementById('sort-select').addEventListener('change', (e) => {
        appState.sortOrder = e.target.value;
        applyFiltersAndRender();
    });

    // Date Filters
    const dateStart = document.getElementById('date-start');
    const dateEnd = document.getElementById('date-end');
    
    dateStart.addEventListener('change', (e) => {
        appState.filters.dateStart = e.target.value;
        applyFiltersAndRender();
    });
    
    dateEnd.addEventListener('change', (e) => {
        appState.filters.dateEnd = e.target.value;
        applyFiltersAndRender();
    });

    // Reset Buttons
    document.getElementById('clear-stages-btn').addEventListener('click', () => {
        appState.filters.stages.clear();
        applyFiltersAndRender();
    });
    document.getElementById('clear-types-btn').addEventListener('click', () => {
        appState.filters.types.clear();
        applyFiltersAndRender();
    });
    document.getElementById('clear-tags-btn').addEventListener('click', () => {
        appState.filters.tags.clear();
        applyFiltersAndRender();
    });
    document.getElementById('clear-dates-btn').addEventListener('click', () => {
        dateStart.value = '';
        dateEnd.value = '';
        appState.filters.dateStart = '';
        appState.filters.dateEnd = '';
        applyFiltersAndRender();
    });
    document.getElementById('reset-all-filters-btn').addEventListener('click', resetAllFilters);
    document.getElementById('empty-reset-btn').addEventListener('click', resetAllFilters);

    // Drawer Close
    document.getElementById('drawer-close').addEventListener('click', closeDrawer);
    document.getElementById('drawer-overlay').addEventListener('click', closeDrawer);
    
    // Drawer Actions
    document.getElementById('drawer-copy-btn').addEventListener('click', copyDrawerLink);
    document.getElementById('drawer-tweet-btn').addEventListener('click', () => {
        tweetRelease(activeDrawerRelease);
    });

    // Manual Refresh
    document.getElementById('refresh-feed-btn').addEventListener('click', handleManualRefresh);
}

function resetAllFilters() {
    appState.filters.search = '';
    appState.filters.stages.clear();
    appState.filters.types.clear();
    appState.filters.tags.clear();
    appState.filters.dateStart = '';
    appState.filters.dateEnd = '';
    
    document.getElementById('global-search').value = '';
    document.getElementById('clear-search-btn').style.display = 'none';
    document.getElementById('date-start').value = '';
    document.getElementById('date-end').value = '';
    
    applyFiltersAndRender();
}

// ==========================================
// DATA FETCHING
// ==========================================
async function fetchReleases(force = false) {
    const loader = document.getElementById('feed-loader');
    const feed = document.getElementById('releases-feed');
    
    // For manual refresh we use a spinner on the button, so we don't hide the feed
    if (!force) {
        loader.style.display = 'flex';
        feed.style.display = 'none';
    }
    
    try {
        const url = force ? '/api/releases?refresh=true' : '/api/releases';
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success && result.data) {
            appState.allReleases = result.data;
            appState.filteredReleases = [...result.data];
            
            // Update cache/fetch text
            updateCacheIndicator(result.last_fetched, result.fetched_fresh);
            
            // Compute Initial Sidebar Filters
            renderSidebarFilters();
            
            // Initial Render
            applyFiltersAndRender();
            
            // Check for deep link query parameter
            if (!force) {
                checkDeepLink();
            }
        } else {
            showError("Failed to fetch release notes: " + (result.error || "Unknown server error"));
        }
    } catch (e) {
        showError("Network error: Could not reach the server API. Check Flask execution.");
    } finally {
        loader.style.display = 'none';
        feed.style.display = appState.filteredReleases.length ? (appState.viewMode === 'list' ? 'flex' : 'grid') : 'none';
    }
}

function updateCacheIndicator(lastFetched, fetchedFresh) {
    const cacheText = document.getElementById('cache-text');
    const statusIcon = document.querySelector('.status-icon');
    
    if (fetchedFresh) {
        statusIcon.style.color = 'var(--accent-teal)';
    } else {
        statusIcon.style.color = 'var(--accent-blue)';
    }
    
    // Get time only
    const dateObj = new Date(lastFetched.replace(' ', 'T'));
    const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    cacheText.textContent = `Feed Updated: ${timeStr}`;
}

function showError(msg) {
    const feed = document.getElementById('releases-feed');
    feed.style.display = 'grid';
    feed.innerHTML = `
        <div class="empty-state-card glass" style="max-width: 100%; grid-column: 1/-1;">
            <div class="empty-icon-wrapper" style="background: rgba(239, 68, 68, 0.1);">
                <i class="fa-solid fa-triangle-exclamation" style="color: var(--accent-red);"></i>
            </div>
            <h2>Something went wrong</h2>
            <p>${msg}</p>
            <button onclick="window.location.reload()" class="btn btn-primary">
                <i class="fa-solid fa-rotate"></i> Reload Page
            </button>
        </div>
    `;
}

// ==========================================
// FILTERING & SORTING LOGIC
// ==========================================
function applyFiltersAndRender() {
    const { search, stages, types, tags, dateStart, dateEnd } = appState.filters;
    
    appState.filteredReleases = appState.allReleases.filter(release => {
        // 1. Text Search Filter
        if (search) {
            const query = search.toLowerCase();
            const textMatch = release.text.toLowerCase().includes(query);
            const titleMatch = release.date.toLowerCase().includes(query);
            const typeMatch = release.type.toLowerCase().includes(query);
            const stageMatch = release.stage.toLowerCase().includes(query);
            const tagsMatch = release.tags.some(tag => tag.toLowerCase().includes(query));
            
            if (!textMatch && !titleMatch && !typeMatch && !stageMatch && !tagsMatch) {
                return false;
            }
        }
        
        // 2. Stage Filter (Multi-select)
        if (stages.size > 0 && !stages.has(release.stage)) {
            return false;
        }
        
        // 3. Type Filter (Multi-select)
        if (types.size > 0 && !types.has(release.type)) {
            return false;
        }
        
        // 4. Tags Filter (Multi-select)
        if (tags.size > 0 && !release.tags.some(tag => tags.has(tag))) {
            return false;
        }
        
        // 5. Date Range Filter
        if (dateStart && release.iso_date && release.iso_date < dateStart) {
            return false;
        }
        if (dateEnd && release.iso_date && release.iso_date > dateEnd) {
            return false;
        }
        
        return true;
    });

    // Apply Sorting
    sortReleases();
    
    // Render Stats, Active Filter Indicators, and Feed
    updateStatsDashboard();
    renderActiveFilterBadges();
    renderFeed();
}

function sortReleases() {
    const order = appState.sortOrder;
    
    appState.filteredReleases.sort((a, b) => {
        if (order === 'date-desc') {
            return b.iso_date.localeCompare(a.iso_date);
        } else if (order === 'date-asc') {
            return a.iso_date.localeCompare(b.iso_date);
        } else if (order === 'type-asc') {
            return a.type.localeCompare(b.type);
        } else if (order === 'stage-asc') {
            return a.stage.localeCompare(b.stage);
        }
        return 0;
    });
}

// ==========================================
// RENDER METHODS
// ==========================================

// Render filter options on Sidebar dynamically
function renderSidebarFilters() {
    // Generate counts for Stage, Type, and Tags using full datasets
    const stagesCounts = {};
    const typesCounts = {};
    const tagsCounts = {};
    
    appState.allReleases.forEach(release => {
        // Count stages
        stagesCounts[release.stage] = (stagesCounts[release.stage] || 0) + 1;
        
        // Count types
        typesCounts[release.type] = (typesCounts[release.type] || 0) + 1;
        
        // Count tags
        release.tags.forEach(tag => {
            tagsCounts[tag] = (tagsCounts[tag] || 0) + 1;
        });
    });

    // Render Stage Filter Group
    const stagesGroup = document.getElementById('stages-filter-group');
    stagesGroup.innerHTML = '';
    
    // Preset sort list of stages
    const knownStages = ['GA', 'Beta (Preview)', 'Alpha', 'Deprecated', 'General'];
    knownStages.forEach(stage => {
        const count = stagesCounts[stage] || 0;
        if (count > 0 || appState.filters.stages.has(stage)) {
            const isActive = appState.filters.stages.has(stage);
            const el = document.createElement('div');
            el.className = `filter-option ${isActive ? 'active' : ''}`;
            el.innerHTML = `
                <span class="filter-option-label">
                    <div class="filter-option-checkbox">
                        <i class="fa-solid fa-check"></i>
                    </div>
                    ${stage}
                </span>
                <span class="filter-count">${count}</span>
            `;
            el.addEventListener('click', () => {
                toggleFilter('stages', stage);
                renderSidebarFilters();
            });
            stagesGroup.appendChild(el);
        }
    });

    // Render Type Filter Group
    const typesGroup = document.getElementById('types-filter-group');
    typesGroup.innerHTML = '';
    
    // Order types by count desc
    const sortedTypes = Object.entries(typesCounts).sort((a, b) => b[1] - a[1]);
    sortedTypes.forEach(([type, count]) => {
        const isActive = appState.filters.types.has(type);
        const el = document.createElement('div');
        el.className = `filter-option ${isActive ? 'active' : ''}`;
        el.innerHTML = `
            <span class="filter-option-label">
                <div class="filter-option-checkbox">
                    <i class="fa-solid fa-check"></i>
                </div>
                ${type}
            </span>
            <span class="filter-count">${count}</span>
        `;
        el.addEventListener('click', () => {
            toggleFilter('types', type);
            renderSidebarFilters();
        });
        typesGroup.appendChild(el);
    });

    // Render Tags Group (Tag cloud)
    const tagsGroup = document.getElementById('tags-filter-group');
    tagsGroup.innerHTML = '';
    
    const sortedTags = Object.entries(tagsCounts).sort((a, b) => b[1] - a[1]);
    sortedTags.forEach(([tag, count]) => {
        const isActive = appState.filters.tags.has(tag);
        const el = document.createElement('span');
        el.className = `tag-cloud-item ${isActive ? 'active' : ''}`;
        el.innerHTML = `${tag} <span style="opacity:0.6;font-size:0.65rem;margin-left:4px;">${count}</span>`;
        el.addEventListener('click', () => {
            toggleFilter('tags', tag);
            renderSidebarFilters();
        });
        tagsGroup.appendChild(el);
    });
}

function toggleFilter(filterKey, value) {
    if (appState.filters[filterKey].has(value)) {
        appState.filters[filterKey].delete(value);
    } else {
        appState.filters[filterKey].add(value);
    }
    applyFiltersAndRender();
}

// Update the mini-dashboard stats at the top of the sidebar
function updateStatsDashboard() {
    // Total count of current filtered items
    document.getElementById('stat-total').textContent = appState.filteredReleases.length;
    
    // Count GA, Beta, and Deprecated stages in the filtered list
    let ga = 0;
    let beta = 0;
    let deprecated = 0;
    
    appState.filteredReleases.forEach(r => {
        if (r.stage === 'GA') ga++;
        else if (r.stage === 'Beta (Preview)') beta++;
        else if (r.stage === 'Deprecated') deprecated++;
    });
    
    document.getElementById('stat-ga').textContent = ga;
    document.getElementById('stat-beta').textContent = beta;
    document.getElementById('stat-deprecated').textContent = deprecated;
}

// Render active filter pills above the feed
function renderActiveFilterBadges() {
    const activeBar = document.getElementById('active-filters-container');
    const tagsList = document.getElementById('active-tags-list');
    
    tagsList.innerHTML = '';
    let hasFilters = false;
    
    // Search
    if (appState.filters.search) {
        hasFilters = true;
        createActiveBadge(tagsList, `Search: "${appState.filters.search}"`, () => {
            appState.filters.search = '';
            document.getElementById('global-search').value = '';
            document.getElementById('clear-search-btn').style.display = 'none';
            applyFiltersAndRender();
        });
    }
    
    // Stages
    appState.filters.stages.forEach(stage => {
        hasFilters = true;
        createActiveBadge(tagsList, stage, () => {
            appState.filters.stages.delete(stage);
            renderSidebarFilters();
            applyFiltersAndRender();
        });
    });

    // Types
    appState.filters.types.forEach(type => {
        hasFilters = true;
        createActiveBadge(tagsList, type, () => {
            appState.filters.types.delete(type);
            renderSidebarFilters();
            applyFiltersAndRender();
        });
    });

    // Tags
    appState.filters.tags.forEach(tag => {
        hasFilters = true;
        createActiveBadge(tagsList, tag, () => {
            appState.filters.tags.delete(tag);
            renderSidebarFilters();
            applyFiltersAndRender();
        });
    });

    // Dates
    if (appState.filters.dateStart || appState.filters.dateEnd) {
        hasFilters = true;
        let dateLabel = '';
        if (appState.filters.dateStart && appState.filters.dateEnd) {
            dateLabel = `${appState.filters.dateStart} to ${appState.filters.dateEnd}`;
        } else if (appState.filters.dateStart) {
            dateLabel = `Since ${appState.filters.dateStart}`;
        } else {
            dateLabel = `Before ${appState.filters.dateEnd}`;
        }
        createActiveBadge(tagsList, dateLabel, () => {
            document.getElementById('date-start').value = '';
            document.getElementById('date-end').value = '';
            appState.filters.dateStart = '';
            appState.filters.dateEnd = '';
            applyFiltersAndRender();
        });
    }

    activeBar.style.display = hasFilters ? 'flex' : 'none';
}

function createActiveBadge(parent, text, onRemove) {
    const el = document.createElement('div');
    el.className = 'active-filter-badge';
    el.innerHTML = `
        <span>${text}</span>
        <button aria-label="Remove filter"><i class="fa-solid fa-xmark"></i></button>
    `;
    el.querySelector('button').addEventListener('click', onRemove);
    parent.appendChild(el);
}

// Render the main feed grid
function renderFeed() {
    const feed = document.getElementById('releases-feed');
    const emptyState = document.getElementById('empty-state');
    
    // Update toolbar counts
    document.getElementById('displayed-count').textContent = appState.filteredReleases.length;
    document.getElementById('total-count').textContent = appState.allReleases.length;
    
    if (appState.filteredReleases.length === 0) {
        feed.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }
    
    feed.style.display = appState.viewMode === 'list' ? 'flex' : 'grid';
    emptyState.style.display = 'none';
    
    feed.innerHTML = '';
    
    appState.filteredReleases.forEach(release => {
        const stageClass = STAGE_CLASSES[release.stage] || 'stage-general';
        const typeClass = 'type-' + release.type.toLowerCase().replace(/\s+/g, '-');
        
        // Highlight search queries safely
        const highlightedTitle = highlightHTML(release.date, appState.filters.search);
        
        // Snippet rendering
        let textSnippet = release.text;
        if (textSnippet.length > 220) {
            textSnippet = textSnippet.substring(0, 220) + '...';
        }
        const highlightedSnippet = highlightHTML(textSnippet, appState.filters.search);
        
        const card = document.createElement('div');
        card.className = `release-card glass glass-hover ${stageClass} ${typeClass}`;
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-haspopup', 'dialog');
        
        // Compute tags list
        const tagsHtml = release.tags.map(tag => `<span class="card-tag">${tag}</span>`).join('');
        
        // Stage Badge type
        const stageBadgeClass = `badge-stage-${release.stage.toLowerCase().replace(/[\s()]+/g, '')}`;
        
        card.innerHTML = `
            <div class="card-header-top">
                <div class="card-date-wrapper">
                    <h2 class="card-date">${highlightedTitle}</h2>
                    <span class="card-relative-time">${getRelativeTime(release.iso_date)}</span>
                </div>
                <div class="card-badges">
                    <span class="badge badge-type">${release.type}</span>
                    <span class="badge ${stageBadgeClass}">${release.stage}</span>
                </div>
            </div>
            
            <div class="card-content-snippet">${highlightedSnippet}</div>
            
            <div class="card-footer">
                <div class="card-tags">${tagsHtml}</div>
                <div class="card-actions-wrapper">
                    <button class="card-csv-btn" title="Export this update to CSV" aria-label="Export update to CSV">
                        <i class="fa-solid fa-file-csv"></i>
                    </button>
                    <button class="card-copy-btn" title="Copy link to clipboard" aria-label="Copy release note link">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button class="card-action-btn" title="View details" aria-label="View details">
                        <i class="fa-solid fa-chevron-right"></i>
                    </button>
                </div>
            </div>
        `;
        
        // Export to CSV click event (preventing drawer toggle)
        const cardCsvBtn = card.querySelector('.card-csv-btn');
        cardCsvBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            exportToCSV(release);
            
            showToast(`Exported update for ${release.iso_date} to CSV`, 'success');
            
            // Visual success feedback
            const icon = cardCsvBtn.querySelector('i');
            icon.className = 'fa-solid fa-check';
            cardCsvBtn.classList.add('copied');
            
            setTimeout(() => {
                icon.className = 'fa-solid fa-file-csv';
                cardCsvBtn.classList.remove('copied');
            }, 1500);
        });
        
        // Copy to clipboard click event (preventing drawer toggle)
        const cardCopyBtn = card.querySelector('.card-copy-btn');
        cardCopyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            
            const shareUrl = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(release.id)}`;
            
            navigator.clipboard.writeText(shareUrl).then(() => {
                showToast('Release link copied to clipboard!', 'success');
                
                const icon = cardCopyBtn.querySelector('i');
                icon.className = 'fa-solid fa-check';
                cardCopyBtn.classList.add('copied');
                cardCopyBtn.title = 'Link copied!';
                
                setTimeout(() => {
                    icon.className = 'fa-regular fa-copy';
                    cardCopyBtn.classList.remove('copied');
                    cardCopyBtn.title = 'Copy link to clipboard';
                }, 2000);
            }).catch(err => {
                console.error("Could not copy link: ", err);
            });
        });
        
        // Click and Enter key events to inspect release item
        const openAction = () => openDrawer(release);
        card.addEventListener('click', openAction);
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openAction();
            }
        });
        
        feed.appendChild(card);
    });
}

// Highlight search query helper (retains HTML structure)
function highlightHTML(html, query) {
    if (!query) return html;
    
    // Escape regex characters
    const escapedQuery = query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    
    // Split on tags to avoid replacing elements/attributes
    const parts = html.split(/(<[^>]+>)/g);
    const highlighted = parts.map(part => {
        if (part.startsWith('<') && part.endsWith('>')) {
            return part;
        }
        return part.replace(regex, '<mark>$1</mark>');
    });
    return highlighted.join('');
}

// Compute relative time string (e.g. "3 days ago")
function getRelativeTime(isoDate) {
    if (!isoDate) return '';
    
    const releaseDate = new Date(isoDate);
    const today = new Date();
    
    // Reset hours to compare dates only
    releaseDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    
    const diffTime = today - releaseDate;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
        return 'Today';
    } else if (diffDays === 1) {
        return 'Yesterday';
    } else if (diffDays < 7) {
        return `${diffDays} days ago`;
    } else if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7);
        return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
    } else {
        const months = Math.floor(diffDays / 30);
        return `${months} month${months > 1 ? 's' : ''} ago`;
    }
}

// ==========================================
// DRAWER (DETAIL SLIDE) PANEL
// ==========================================
let activeDrawerRelease = null;

function openDrawer(release) {
    activeDrawerRelease = release;
    
    document.getElementById('drawer-date').textContent = release.date;
    document.getElementById('drawer-time').textContent = getRelativeTime(release.iso_date);
    
    // Type and Stage badges
    const typeBadge = document.getElementById('drawer-badge-type');
    typeBadge.textContent = release.type;
    // reset class and add type-specific coloring
    typeBadge.className = 'badge badge-type';
    
    const stageBadge = document.getElementById('drawer-badge-stage');
    stageBadge.textContent = release.stage;
    stageBadge.className = `badge badge-stage-${release.stage.toLowerCase().replace(/[\s()]+/g, '')}`;
    
    // Document title
    document.getElementById('drawer-title').innerHTML = `Release Note Update`;
    
    // Render Tags in Drawer
    const tagsContainer = document.getElementById('drawer-tags-container');
    tagsContainer.innerHTML = release.tags.map(tag => `<span class="card-tag" style="font-size:0.8rem;padding:4px 10px;">${tag}</span>`).join('');
    
    // Content HTML (with search highlighting inside drawer)
    const highlightedContent = highlightHTML(release.html, appState.filters.search);
    document.getElementById('drawer-content').innerHTML = highlightedContent;
    
    // Official Docs link button
    const docsBtn = document.getElementById('drawer-docs-btn');
    docsBtn.href = release.link;
    
    // Reset copy button status
    const copyBtn = document.getElementById('drawer-copy-btn');
    copyBtn.innerHTML = `<i class="fa-regular fa-copy"></i> Copy Link`;
    copyBtn.classList.remove('btn-primary');
    copyBtn.classList.add('btn-secondary');
    
    // Slide Panel
    document.getElementById('drawer-overlay').classList.add('active');
    document.getElementById('details-drawer').classList.add('active');
    
    // Add current note ID to URL hash without reloading page
    history.pushState(null, null, `?id=${encodeURIComponent(release.id)}`);
}

function closeDrawer() {
    activeDrawerRelease = null;
    document.getElementById('drawer-overlay').classList.remove('active');
    document.getElementById('details-drawer').classList.remove('active');
    
    // Remove query params
    history.pushState(null, null, window.location.pathname);
}

// Copy sharing link
function copyDrawerLink() {
    if (!activeDrawerRelease) return;
    
    const shareUrl = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(activeDrawerRelease.id)}`;
    
    navigator.clipboard.writeText(shareUrl).then(() => {
        showToast('Link copied to clipboard!', 'success');
        
        const copyBtn = document.getElementById('drawer-copy-btn');
        copyBtn.innerHTML = `<i class="fa-solid fa-check"></i> Link Copied!`;
        copyBtn.classList.remove('btn-secondary');
        copyBtn.classList.add('btn-primary');
        
        setTimeout(() => {
            if (activeDrawerRelease) {
                copyBtn.innerHTML = `<i class="fa-regular fa-copy"></i> Copy Link`;
                copyBtn.classList.remove('btn-primary');
                copyBtn.classList.add('btn-secondary');
            }
        }, 3000);
    }).catch(err => {
        console.error("Could not copy link: ", err);
    });
}

// Check if deep link ?id=... is present in search parameters
function checkDeepLink() {
    const urlParams = new URLSearchParams(window.location.search);
    const releaseId = urlParams.get('id');
    
    if (releaseId) {
        const matchingRelease = appState.allReleases.find(r => r.id === releaseId);
        if (matchingRelease) {
            // Found it, open the drawer
            openDrawer(matchingRelease);
        }
    }
}

// Handle Manual Refresh button click
async function handleManualRefresh() {
    const refreshBtn = document.getElementById('refresh-feed-btn');
    if (refreshBtn.classList.contains('spinning')) return;
    
    refreshBtn.classList.add('spinning');
    refreshBtn.setAttribute('disabled', 'true');
    
    await fetchReleases(true);
    
    // Add a visual confirmation delay before removing the spinning state
    setTimeout(() => {
        refreshBtn.classList.remove('spinning');
        refreshBtn.removeAttribute('disabled');
        showToast('Release feed successfully refreshed!', 'info');
    }, 600);
}

// Tweet about a specific release update
function tweetRelease(release) {
    if (!release) return;
    
    const maxTextLength = 130;
    let textSnippet = release.text.replace(/\s+/g, ' ');
    if (textSnippet.length > maxTextLength) {
        textSnippet = textSnippet.substring(0, maxTextLength) + '...';
    }
    
    const tweetText = `BigQuery ${release.type} (${release.stage}): "${textSnippet}"`;
    const shareUrl = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(release.id)}`;
    
    // Generate Twitter/X share Intent URL
    const hashtags = 'BigQuery,GoogleCloud,GCP';
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(shareUrl)}&hashtags=${hashtags}`;
    
    window.open(twitterIntentUrl, '_blank');
}

// Show standard toast notifications
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const iconClass = type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-info';
    toast.innerHTML = `<i class="${iconClass}"></i><span>${message}</span>`;
    
    container.appendChild(toast);
    
    // Auto remove toast after 3 seconds with standard ease-out transitions
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

// Export a single release update to a CSV file download
function exportToCSV(release) {
    if (!release) return;
    
    const headers = ['ID', 'Date', 'ISO Date', 'Type', 'Stage', 'Tags', 'Documentation Link', 'Description'];
    
    // Escapes text fields containing double quotes or commas standardly for CSV parsing
    const cleanField = (str) => {
        if (!str) return '""';
        const escaped = str.replace(/"/g, '""').replace(/\r?\n|\r/g, ' ');
        return `"${escaped}"`;
    };
    
    const tagsStr = release.tags.join('; ');
    
    const row = [
        cleanField(release.id),
        cleanField(release.date),
        cleanField(release.iso_date),
        cleanField(release.type),
        cleanField(release.stage),
        cleanField(tagsStr),
        cleanField(release.link),
        cleanField(release.text)
    ];
    
    const csvContent = headers.join(',') + '\n' + row.join(',');
    
    // Generate a file download in the browser
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    // Format descriptive filename (e.g. BQ_Release_Feature_2026-06-17.csv)
    const sanitizedType = release.type.replace(/\s+/g, '_');
    const filename = `BQ_Release_${sanitizedType}_${release.iso_date}.csv`;
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
