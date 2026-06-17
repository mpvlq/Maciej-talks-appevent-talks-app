# BigQuery Release Notes Explorer 🚀

A premium, modern web application built with Python Flask and plain vanilla HTML5, CSS3, and JavaScript that fetches Google Cloud's BigQuery Release Notes XML feed, parses it, structures the data, and displays it in an elegant, glassmorphism-designed interactive dashboard.

---

## ✨ Key Features

1. **Intelligent RSS Parser & Cache**:
   - Downloads and parses Google's raw XML Atom feed.
   - Standardizes dates, formats, and handles content rendering.
   - Built-in **10-minute server-side memory caching** to minimize latency and prevent rate-limiting.
2. **Automated Stage Classification**:
   - Parses the content of releases to tag them by launch stages: **GA** (Generally Available), **Beta (Preview)**, **Alpha**, **Deprecated**, or **General**.
3. **Smart Topic Tagger**:
   - Scans updates using keyword analysis to auto-assign topic categories like *AI & Machine Learning*, *SQL & Functions*, *Security & Access*, *Storage & Partitioning*, *Performance & Optimization*, *BigQuery Omni*, and *Admin & Billing*.
4. **Real-time Fuzzy Text Search**:
   - Search across dates, titles, types, stages, and tags.
   - Features a tag-safe HTML keyword highlighter (no broken link tags or code elements!).
5. **Multi-Select Filter Sidebar**:
   - Refine updates by Stage, Type, Topic tags, or custom Date Ranges.
   - Filter options display dynamic counts showing how many updates match each classification.
6. **Premium Sliding Drawer Panel**:
   - Deep-dive into individual release details inside a right-sliding sheet with full HTML rendering, styled code elements, and clickable reference links.
7. **Production-Grade Deep Linking**:
   - Share button copies a URL with a query parameter (e.g., `?id=some_id`). Loading that link automatically scrolls, highlights, and opens that specific release note inside the detail drawer.
8. **Manual Refresh & Spinner**:
   - Clicking the Header Refresh button triggers a spinner animation and calls the backend with `?refresh=true` to clear server caches, instantly fetching the latest BigQuery updates.
9. **Interactive Twitter / X Sharing**:
   - Select any update and Tweet about it instantly. The Twitter integration formats a clean text summary and appends a functional deep-link to the release note.
10. **Interactive Design System**:
    - Glassmorphic container overlays with neon accents, customizable grids/lists, dark-mode/light-mode toggles, custom loading animations, and full responsiveness.

---

## 📂 Project Structure

```text
bq-releases-notes/
├── templates/
│   └── index.html         # Main semantic HTML structure
├── static/
│   ├── css/
│   │   └── styles.css     # Design tokens, variables, layout, & glassmorphism
│   └── js/
│       └── main.js        # App state, filters, regex highlighter, and drawer
├── app.py                 # Flask Server & RSS XML Parser
├── requirements.txt       # Dependencies
└── README.md              # Project documentation
```

---

## 🛠️ Getting Started

### Prerequisites
Make sure you have **Python 3.8+** installed. You can check your version using:
```bash
python --version
```

### Installation

1. Clone or open the workspace folder.
2. Install the required Python packages:
   ```bash
   pip install -r requirements.txt
   ```

### Running the App

Start the Flask application:
```bash
python app.py
```

By default, Flask will run in developer mode and serve the website locally at:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🧪 Technical Implementation Highlights

### 1. Sibling Headings Parser (app.py)
Google structures release notes by date (`<entry>`), placing individual updates under headings (`<h3>`). The parser reads these headers and uses Python's `BeautifulSoup` to group all sibling elements (paragraphs, tables, lists) under each header until the next `<h3>`. This successfully separates grouped updates into individual, filterable card components.

### 2. Tag-Safe Regex Highlighter (main.js)
To prevent search term highlighting from corrupting HTML elements (like modifying `<a href="/ml">` if searching for `ml`), the highlighting algorithm splits the HTML block by angle brackets, performs the regex replacement **only** on plain text nodes, and joins them back together:
```javascript
const parts = html.split(/(<[^>]+>)/g);
const highlighted = parts.map(part => {
    if (part.startsWith('<') && part.endsWith('>')) return part;
    return part.replace(regex, '<mark>$1</mark>');
});
```

### 3. Responsive Layout
Utilizes CSS grid systems, flexboxes, and HSL relative variables to adapt flawlessly from massive 4K monitors down to mobile devices. On mobile, the sidebar collapses and slides above/below the feed, and the card layout becomes a single vertical layout.
