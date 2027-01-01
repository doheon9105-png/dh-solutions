package kr.dh.solutions;

import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import javax.xml.parsers.*;
import org.w3c.dom.*;

/** PC 프로그램과 안드로이드 앱이 함께 쓰는 부분. 안드로이드 변환기 때문에 자바 8 문법만 쓰고 람다는 쓰지 않는다. */
public class Core {
    public static final class Reply {
        public final int code; public final String type; public final byte[] body;
        public Reply(int code, String type, byte[] body) { this.code = code; this.type = type; this.body = body; }
        public Reply(int code, String type, String body) { this(code, type, body.getBytes(StandardCharsets.UTF_8)); }
    }
    static final class Member {
        final int id; final String major, term, name, phone, company, title, photo;
        Member(int id, String major, String term, String name, String phone, String company, String title, String photo) {
            this.id = id; this.major = major; this.term = term; this.name = name; this.phone = phone; this.company = company; this.title = title; this.photo = photo;
        }
    }

    private static final String KEEP = "<script src=\"/keep.js\"></script>";

    final Path dbFile; final Path rosterFile; final Path source;
    private volatile List<Member> members = Collections.emptyList();
    private volatile String info = "", error = "";

    /** source: 바뀌면 다시 복사해 올 원본 엑셀. 없으면 null */
    public Core(Path dbFile, Path rosterFile, Path source) { this.dbFile = dbFile; this.rosterFile = rosterFile; this.source = source; }

    /** 읽히는 명단일 때만 기존 명단을 바꾼다. */
    public synchronized void importRoster(InputStream in) throws Exception {
        Files.createDirectories(rosterFile.getParent());
        Path tmp = rosterFile.resolveSibling("import.tmp");
        try {
            Files.copy(in, tmp, StandardCopyOption.REPLACE_EXISTING);
            readRoster(tmp);
            Files.move(tmp, rosterFile, StandardCopyOption.REPLACE_EXISTING);
        } finally { Files.deleteIfExists(tmp); }
        loadRoster();
    }

    public synchronized void clearRoster() throws IOException { Files.deleteIfExists(rosterFile); members = Collections.emptyList(); info = ""; error = ""; }

    public synchronized void loadRoster() {
        error = "";
        try {
            if (source != null && Files.exists(source) && (!Files.exists(rosterFile)
                    || Files.getLastModifiedTime(source).compareTo(Files.getLastModifiedTime(rosterFile)) > 0)) {
                Files.createDirectories(rosterFile.getParent());
                Path tmp = rosterFile.resolveSibling("import.tmp");
                try {
                    Files.copy(source, tmp, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.COPY_ATTRIBUTES);
                    readRoster(tmp);
                    Files.move(tmp, rosterFile, StandardCopyOption.REPLACE_EXISTING);
                } finally { Files.deleteIfExists(tmp); }
            } else if (source != null && !Files.exists(source) && !Files.exists(rosterFile)) error = "명단 엑셀을 찾지 못했습니다: " + source;
        } catch (Exception e) { e.printStackTrace(); error = "새 명단을 읽지 못했습니다: " + e.getMessage(); }
        try {
            if (Files.exists(rosterFile)) {
                members = readRoster(rosterFile);
                info = "명단 저장일 " + new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.KOREA).format(new Date(Files.getLastModifiedTime(rosterFile).toMillis()));
            }
        } catch (Exception e) { e.printStackTrace(); error = "명단을 읽지 못했습니다: " + e.getMessage(); }
    }

    /** 화면이 부르는 주소 가운데 두 기기에서 똑같이 처리하는 것. 모르는 주소면 null */
    public Reply get(String path) throws IOException {
        switch (path) {
            case "/": return web("index.html", "text/html");
            case "/app.js": return web("app.js", "text/javascript");
            case "/app.css": return web("app.css", "text/css");
            case "/icon.png": return web("icon.png", "image/png");
            case "/keep.js": return web("keep.js", "text/javascript");
            case "/game/game.js": return web("game/game.js", "text/javascript");
            case "/game/game.html":
                String h = new String(web("game/game.html", "text/html").body, StandardCharsets.UTF_8);
                int end = h.lastIndexOf("</body>");
                return new Reply(200, "text/html", end < 0 ? h + KEEP : h.substring(0, end) + KEEP + h.substring(end));
            case "/game/startup-db.json":
            case "/startup-db.json": // 저장 폴더에 새 DB를 넣어 두면 프로그램에 든 것 대신 읽는다
                return dbFile != null && Files.exists(dbFile) ? new Reply(200, "application/json", Files.readAllBytes(dbFile)) : web("startup-db.json", "application/json");
            case "/api/roster": return new Reply(200, "application/json", rosterJson());
            default:
        }
        if (path.startsWith("/photo/")) return photo(path.substring(7));
        return null;
    }

    static Reply web(String name, String type) throws IOException {
        try (InputStream in = Core.class.getResourceAsStream("/web/" + name)) { return new Reply(200, type, bytes(in)); }
    }

    Reply photo(String id) throws IOException {
        List<Member> ms = members;
        int i = id.matches("\\d{1,6}") ? Integer.parseInt(id) : -1;
        if (i < 0 || i >= ms.size() || ms.get(i).photo == null) return new Reply(404, "text/plain", "not found");
        try (ZipFile z = new ZipFile(rosterFile.toFile())) {
            ZipEntry e = z.getEntry(ms.get(i).photo);
            try (InputStream in = z.getInputStream(e)) { return new Reply(200, e.getName().endsWith("png") ? "image/png" : "image/jpeg", bytes(in)); }
        }
    }

    static byte[] bytes(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    static List<Member> readRoster(Path file) throws Exception {
        List<Member> out = new ArrayList<>();
        try (ZipFile z = new ZipFile(file.toFile())) {
            List<String> shared = new ArrayList<>();
            if (z.getEntry("xl/sharedStrings.xml") != null)
                for (Element si : kids(xml(z, "xl/sharedStrings.xml"), "si")) shared.add(text(si));
            Map<String, String> wbRels = rels(z, "xl/workbook.xml");
            for (Element sh : all(xml(z, "xl/workbook.xml"), "sheet")) {
                String path = wbRels.get(relId(sh, "id"));
                if (path == null || z.getEntry(path) == null) continue;
                Map<Integer, String> photos = new HashMap<>();
                for (String t : rels(z, path).values()) if (t.contains("/drawings/") && t.endsWith(".xml")) photos.putAll(photos(z, t));
                Map<String, String> col = null;
                for (Element row : all(xml(z, path), "row")) {
                    int r = Integer.parseInt(row.getAttribute("r"));
                    Map<String, String> v = new HashMap<>();
                    for (Element c : kids(row, "c")) v.put(c.getAttribute("r").replaceAll("\\d", ""), cell(c, shared));
                    if (col == null) {
                        if (v.containsValue("성명")) { col = new HashMap<>(); for (Map.Entry<String, String> e : v.entrySet()) col.put(e.getValue(), e.getKey()); }
                        continue;
                    }
                    String name = get(v, col, "성명");
                    if (name.isEmpty()) continue;
                    out.add(new Member(out.size(), sh.getAttribute("name"), get(v, col, "기수"), name, get(v, col, "연락처"),
                            get(v, col, "직장"), get(v, col, "직급"), photos.get(r - 1)));
                }
            }
        }
        if (out.isEmpty()) throw new IOException("'성명' 열이 있는 명단이 없습니다.");
        return out;
    }

    static String get(Map<String, String> v, Map<String, String> col, String key) {
        String s = v.getOrDefault(col.getOrDefault(key, "?"), "").trim();
        return s.equals("-") ? "" : s;
    }

    static String cell(Element c, List<String> shared) {
        String t = c.getAttribute("t");
        if (t.equals("inlineStr")) return text(c);
        List<Element> v = kids(c, "v");
        if (v.isEmpty()) return "";
        String s = v.get(0).getTextContent();
        return t.equals("s") ? shared.get(Integer.parseInt(s.trim())) : s.endsWith(".0") ? s.substring(0, s.length() - 2) : s;
    }

    static String text(Element e) { StringBuilder b = new StringBuilder(); for (Element t : all(e, "t")) b.append(t.getTextContent()); return b.toString(); }

    static Map<Integer, String> photos(ZipFile z, String drawing) throws Exception {
        Map<String, String> rel = rels(z, drawing);
        Map<Integer, String> out = new HashMap<>();
        for (String kind : new String[]{"oneCellAnchor", "twoCellAnchor"})
            for (Element a : all(xml(z, drawing), kind)) {
                List<Element> from = kids(a, "from"), blip = all(a, "blip");
                if (from.isEmpty() || blip.isEmpty()) continue;
                int row = Integer.parseInt(kids(from.get(0), "row").get(0).getTextContent().trim());
                String t = rel.get(relId(blip.get(0), "embed"));
                if (t != null) out.put(row, t);
            }
        return out;
    }

    static String relId(Element e, String n) {
        return e.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", n);
    }

    static Map<String, String> rels(ZipFile z, String part) throws Exception {
        int i = part.lastIndexOf('/');
        String dir = part.substring(0, i + 1), name = dir + "_rels/" + part.substring(i + 1) + ".rels";
        Map<String, String> m = new HashMap<>();
        if (z.getEntry(name) == null) return m;
        for (Element r : all(xml(z, name), "Relationship")) {
            if (r.getAttribute("TargetMode").equals("External")) continue;
            String t = r.getAttribute("Target");
            m.put(r.getAttribute("Id"), t.startsWith("/") ? t.substring(1) : URI.create("/" + dir).resolve(t).getPath().substring(1));
        }
        return m;
    }

    static Element xml(ZipFile z, String name) throws Exception {
        DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
        f.setNamespaceAware(true);
        // 안드로이드 파서는 이 설정을 모르며 외부 문서도 읽지 않는다
        try { f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true); } catch (ParserConfigurationException ignored) {}
        try (InputStream in = z.getInputStream(z.getEntry(name))) { return f.newDocumentBuilder().parse(in).getDocumentElement(); }
    }

    static List<Element> all(Element e, String n) {
        NodeList l = e.getElementsByTagNameNS("*", n);
        List<Element> out = new ArrayList<>(l.getLength());
        for (int i = 0; i < l.getLength(); i++) out.add((Element) l.item(i));
        return out;
    }

    static List<Element> kids(Element e, String n) {
        List<Element> out = new ArrayList<>();
        for (Node k = e.getFirstChild(); k != null; k = k.getNextSibling())
            if (k instanceof Element && n.equals(k.getLocalName())) out.add((Element) k);
        return out;
    }

    String rosterJson() {
        StringBuilder b = new StringBuilder("{\"info\":" + q(info) + ",\"error\":" + q(error) + ",\"linked\":" + (source != null) + ",\"members\":[");
        String comma = "";
        for (Member m : members) {
            b.append(comma).append("{\"id\":").append(m.id).append(",\"major\":").append(q(m.major)).append(",\"term\":").append(q(m.term))
             .append(",\"name\":").append(q(m.name)).append(",\"phone\":").append(q(m.phone)).append(",\"company\":").append(q(m.company))
             .append(",\"title\":").append(q(m.title)).append(",\"photo\":").append(m.photo != null).append('}');
            comma = ",";
        }
        return b.append("]}").toString();
    }

    public static String q(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray())
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        return b.append('"').toString();
    }
}
