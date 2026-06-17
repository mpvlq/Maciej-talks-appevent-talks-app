import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 600  # 10 minutes cache
cached_releases = None
last_fetch_time = 0

# Helper function to categorize the stage
def determine_stage(html_content, heading_type):
    content_lower = html_content.lower()
    heading_lower = heading_type.lower()
    
    if "deprecation" in heading_lower or "deprecated" in heading_lower or "deprecated" in content_lower:
        return "Deprecated"
    if "generally available" in content_lower or " ga " in content_lower or "(ga)" in content_lower:
        return "GA"
    if "preview" in content_lower or "beta" in content_lower:
        return "Beta (Preview)"
    if "alpha" in content_lower:
        return "Alpha"
    
    return "General"

# Helper function to tag release items based on content keywords
def extract_tags(html_content):
    soup = BeautifulSoup(html_content, "html.parser")
    text = soup.get_text().lower()
    tags = []
    
    tag_keywords = {
        "AI & Machine Learning": ["embedding", "ml", "vertex", "model", "prediction", "translate", "llm", "ai", "gemini"],
        "SQL & Functions": ["sql", "query", "queries", "function", "operator", "select", "syntax", "ddl", "dml", "procedure"],
        "Security & Access": ["security", "encryption", "kms", "iam", "access control", "permission", "policy", "policies", "vpc", "authorized", "row-level", "column-level", "credential"],
        "Storage & Partitioning": ["partition", "cluster", "clustering", "table", "metadata", "schema", "storage", "parquet", "orc", "avro", "iceberg", "delta", "physical bytes"],
        "Admin & Billing": ["admin", "billing", "cost", "capacity", "reservation", "monitoring", "metrics", "logging", "audit", "job", "project", "organization"],
        "Data Pipelines & Ingestion": ["load", "loading", "export", "stream", "streaming", "ingest", "ingestion", "transfer", "dts", "pub/sub", "cloud storage", "gcs"],
        "Performance & Optimization": ["performance", "speed", "optimizer", "execution", "materialized view", "search index", "cache", "caching", "acceleration"],
        "BigQuery Omni": ["omni", "aws", "azure", "s3", "blob storage", "cross-cloud"]
    }
    
    for tag, keywords in tag_keywords.items():
        if any(keyword in text for keyword in keywords):
            tags.append(tag)
            
    # Default tag if none matched
    if not tags:
        tags.append("Core Platform")
        
    return tags

def parse_xml_feed(xml_data):
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('atom:entry', ns)
    
    parsed_items = []
    
    for entry in entries:
        title = entry.find('atom:title', ns)
        date_str = title.text.strip() if title is not None else "Unknown Date"
        
        updated = entry.find('atom:updated', ns)
        iso_date = updated.text.strip() if updated is not None else ""
        if iso_date:
            # Standardize date string to YYYY-MM-DD
            match = re.match(r'^(\d{4}-\d{2}-\d{2})', iso_date)
            if match:
                iso_date = match.group(1)
                
        entry_id_el = entry.find('atom:id', ns)
        entry_id = entry_id_el.text.strip() if entry_id_el is not None else date_str
        
        link_el = entry.find("atom:link[@rel='alternate']", ns)
        link = link_el.attrib.get('href', '') if link_el is not None else 'https://cloud.google.com/bigquery/docs/release-notes'
        
        content_el = entry.find('atom:content', ns)
        if content_el is None or not content_el.text:
            continue
            
        content_html = content_el.text.strip()
        soup = BeautifulSoup(content_html, 'html.parser')
        
        # Look for custom release splits (Google uses h3 tags for features/changes/fixes)
        h3_tags = soup.find_all('h3')
        
        if not h3_tags:
            # Fallback if no h3 is found
            stage = determine_stage(content_html, "General")
            tags = extract_tags(content_html)
            parsed_items.append({
                'id': f"{entry_id}_0",
                'date': date_str,
                'iso_date': iso_date,
                'link': link,
                'type': 'General',
                'stage': stage,
                'tags': tags,
                'html': content_html,
                'text': soup.get_text().strip()
            })
            continue
            
        for i, h3 in enumerate(h3_tags):
            item_type = h3.get_text(strip=True)
            
            # Find all siblings until the next h3 tag
            siblings = []
            sibling = h3.next_sibling
            while sibling and sibling.name != 'h3':
                if sibling.name:
                    siblings.append(str(sibling))
                elif isinstance(sibling, str) and sibling.strip():
                    # Preserve text node siblings wrapped in simple tags if needed
                    siblings.append(f"<p>{sibling.strip()}</p>")
                sibling = sibling.next_sibling
                
            item_html = "".join(siblings).strip()
            item_soup = BeautifulSoup(item_html, 'html.parser')
            item_text = item_soup.get_text().strip()
            
            stage = determine_stage(item_html, item_type)
            tags = extract_tags(item_html)
            
            parsed_items.append({
                'id': f"{entry_id}_{i}",
                'date': date_str,
                'iso_date': iso_date,
                'link': link,
                'type': item_type,
                'stage': stage,
                'tags': tags,
                'html': item_html,
                'text': item_text
            })
            
    return parsed_items

def get_release_notes(force_refresh=False):
    global cached_releases, last_fetch_time
    now = time.time()
    
    if not force_refresh and cached_releases and (now - last_fetch_time) < CACHE_DURATION:
        return cached_releases, False
        
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BQReleaseNotesViewer/1.0'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
            
        cached_releases = parse_xml_feed(xml_data)
        last_fetch_time = now
        return cached_releases, True
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # Fallback to cached data if remote call fails
        if cached_releases:
            return cached_releases, False
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    from flask import request
    try:
        force_refresh = request.args.get('refresh', 'false').lower() == 'true'
        releases, fetched_fresh = get_release_notes(force_refresh=force_refresh)
        return jsonify({
            'success': True,
            'fetched_fresh': fetched_fresh,
            'last_fetched': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(last_fetch_time)),
            'data': releases
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Set host to 127.0.0.1 and port 5000
    app.run(debug=True, host='127.0.0.1', port=5000)
