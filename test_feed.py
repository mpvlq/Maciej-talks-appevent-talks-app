import urllib.request
import xml.etree.ElementTree as ET

url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
try:
    with urllib.request.urlopen(url) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    print("Root tag:", root.tag)
    
    # Namespaces are usually present in Atom/RSS feeds. Let's find namespaces.
    namespaces = dict([node for _, node in ET.iterparse(open("feed_sample.xml", "wb") if False else urllib.request.urlopen(url), events=('start-ns',))])
    print("Namespaces:", namespaces)
    
    # Print the first entry
    # Atom namespaces are typically 'http://www.w3.org/2005/Atom'
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('atom:entry', ns)
    print("Number of entries:", len(entries))
    if entries:
        first = entries[0]
    print("=== FIRST ENTRY ===")
    print("Title:", first.find('atom:title', ns).text)
    print("Updated:", first.find('atom:updated', ns).text)
    content = first.find('atom:content', ns).text
    print("Content:\n", content)
    
    print("\n=== FIRST 5 ENTRIES ===")
    for entry in entries[:5]:
        print("- Title:", entry.find('atom:title', ns).text)
except Exception as e:
    print("Error:", e)
