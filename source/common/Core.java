package kr.dh.solutions;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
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

    /** 프로그램 본체의 번호. 화면 파일만으로는 안 되고 재설치가 필요한 변경을 할 때 올린다. */
    static final int SHELL = 1;
    static final String UPDATE_URL = "https://raw.githubusercontent.com/doheon9105-png/dh-solutions/main/update/";
    /** 업데이트 서명을 확인하는 공개 키. 짝이 되는 개인 키는 공개 저장소에 올리지 않는다. */
    static final String UPDATE_KEY = "MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAtITVZMrKZn1aXdna3Nce13u6fWP0n5hYol+NyWDjKLByGURhJFqmp6MMj9fTlFZTbiBtD08AkTTadzHOGBRBbqK2Ra66oP4a+KuQeriulfGcifZq0YJR6eyvpa9QW9JxVhRXinluLBo5nlBgFsZiJ+PStvE6IG9B8Tz1LUZQpnGDa5DXnJkBORZtzZM8b6D4qj+xvjhv7RVREWPWWcWoBIhbGv9Rbd33uiCAe6idchOE0BElY+9T+WnzKWi5eKC3TaXLkQ0eNP8lvQxFdG7NWQ3hJ56vKUd3wyDqiR2LlKvo9N7duudDNP50tjJmVFQjrifNwufrIFrDQx9O5LlrX2eJyZ4rss2mgBA+p28lT5lFyLI5LQyK9tsQ8zY8TC/DQLWdxqk3nMoyI90g4HkBguh1PYKWTTtHa+84l06QKi9xnpL+Gq5kxAos0GHwvDKzQuCKINww4+u41qHtDDu4rv8CFoS9kYAB4f2mMDVLuU3XxMDyu2PdPBXmWexOnmnXAgMBAAE=";
    private static final int MAX_ZIP = 30 << 20, MAX_FILES = 100 << 20;

    final Path dbFile; final Path rosterFile; final Path source; final Path updateDir;
    /** 내려받아 적용한 화면 파일. 없으면 null이고 프로그램에 든 파일을 쓴다. */
    private volatile Map<String, byte[]> live;
    private volatile String updateState = "";
    private volatile long nextCheck = 0;
    private boolean checking;
    private volatile List<Member> members = Collections.emptyList();
    private volatile String info = "", error = "";

    /** source: 바뀌면 다시 복사해 올 원본 엑셀. 없으면 null */
    public Core(Path dbFile, Path rosterFile, Path source, Path updateDir) { this.dbFile = dbFile; this.rosterFile = rosterFile; this.source = source; this.updateDir = updateDir; }

    // ---------- 재설치 없는 업데이트 ----------
    // latest.txt: "DH-UPDATE-1", 버전, 필요한 본체 번호, web-버전.zip의 SHA-256, 앞 네 줄의 서명. 확인에 실패하면 쓰던 버전을 그대로 쓴다.

    private static String[] manifest(byte[] b) throws Exception {
        String[] l = new String(b, StandardCharsets.UTF_8).trim().split("\n");
        if (l.length != 5 || !l[0].equals("DH-UPDATE-1") || !l[1].matches("\\d{1,3}\\.\\d{1,2}\\.\\d{1,2}")) throw new IOException("업데이트 정보 형식이 다릅니다.");
        Signature g = Signature.getInstance("SHA256withRSA");
        g.initVerify(KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(UPDATE_KEY))));
        g.update((l[0] + "\n" + l[1] + "\n" + l[2] + "\n" + l[3] + "\n").getBytes(StandardCharsets.UTF_8));
        if (!g.verify(Base64.getDecoder().decode(l[4]))) throw new IOException("업데이트 서명이 맞지 않습니다.");
        return l;
    }

    private static Map<String, byte[]> unpack(byte[] zip, String[] m) throws Exception {
        StringBuilder hex = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(zip)) hex.append(String.format("%02x", x & 255));
        if (!hex.toString().equals(m[3])) throw new IOException("업데이트 파일이 손상되었습니다.");
        Map<String, byte[]> files = new HashMap<>();
        int total = 0;
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                if (e.isDirectory()) continue;
                byte[] b = limited(z, MAX_FILES - total); total += b.length;
                files.put(e.getName(), b);
            }
        }
        for (String need : new String[]{"index.html", "app.js", "app.css", "startup-db.json", "game/game.html", "game/game.js"})
            if (!files.containsKey(need)) throw new IOException("업데이트에 빠진 파일이 있습니다: " + need);
        if (!m[1].equals(new String(files.get("version.txt"), StandardCharsets.UTF_8).trim())) throw new IOException("업데이트 버전이 맞지 않습니다.");
        return files;
    }

    static int number(String v) { String[] p = v.trim().split("\\."); return Integer.parseInt(p[0]) * 10000 + Integer.parseInt(p[1]) * 100 + Integer.parseInt(p[2]); }

    String version() throws IOException { return new String(file("version.txt"), StandardCharsets.UTF_8).trim(); }

    /** 전에 받아 둔 업데이트를 다시 확인하고 쓴다. 새로 설치한 본체가 더 새것이면 받아 둔 것은 지운다. */
    public synchronized void loadUpdate() {
        Path man = updateDir.resolve("latest.txt");
        try {
            if (!Files.exists(man)) return;
            String[] m = manifest(Files.readAllBytes(man));
            if (number(m[1]) > number(version()) && Integer.parseInt(m[2]) <= SHELL) live = unpack(Files.readAllBytes(updateDir.resolve("web-" + m[1] + ".zip")), m);
            else clean(null);
        } catch (Exception e) { e.printStackTrace(); try { clean(null); } catch (IOException ignored) {} }
    }

    private void clean(String keep) throws IOException {
        try (DirectoryStream<Path> d = Files.newDirectoryStream(updateDir)) {
            for (Path p : d) if (keep == null || !(p.getFileName().toString().equals(keep) || p.getFileName().toString().equals("latest.txt"))) Files.deleteIfExists(p);
        }
    }

    /** 첫 화면을 열 때 뒤에서 확인한다. 화면은 기다리지 않는다. */
    private synchronized void startCheck() {
        long now = System.currentTimeMillis();
        if (checking || (now < nextCheck && nextCheck - now <= 600000)) return;
        checking = true;
        Thread t = new Thread("update") { @Override public void run() {
            long wait = 600000;
            try { check(); } catch (Exception e) { System.err.println("update: " + e); updateState = "offline"; wait = 60000; }
            synchronized (Core.this) { checking = false; nextCheck = System.currentTimeMillis() + wait; }
        } };
        t.setDaemon(true); t.start();
    }

    private void check() throws Exception {
        String base = System.getProperty("dh.update", UPDATE_URL); // 시험용 주소. 어디서 받든 서명은 똑같이 확인한다
        byte[] raw = download(base + "latest.txt", 8192);
        String[] m = manifest(raw);
        if (number(m[1]) <= number(version())) { updateState = "latest"; return; }
        if (Integer.parseInt(m[2]) > SHELL) { updateState = "reinstall"; return; }
        String name = "web-" + m[1] + ".zip";
        byte[] zip = download(base + name, MAX_ZIP);
        Map<String, byte[]> files = unpack(zip, m);
        Files.createDirectories(updateDir);
        write(name, zip); write("latest.txt", raw);
        live = files; updateState = "latest";
        clean(name);
    }

    private void write(String name, byte[] b) throws IOException {
        Path tmp = updateDir.resolve(name + ".tmp");
        Files.write(tmp, b);
        Files.move(tmp, updateDir.resolve(name), StandardCopyOption.REPLACE_EXISTING);
    }

    private static byte[] download(String url, int max) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(20000); c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) { return limited(in, max); }
        } finally { c.disconnect(); }
    }

    private static byte[] limited(InputStream in, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) { if (o.size() + n > max) throw new IOException("업데이트 파일이 너무 큽니다."); o.write(b, 0, n); }
        return o.toByteArray();
    }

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
            case "/":
                startCheck();
                return new Reply(200, "text/html", new String(file("index.html"), StandardCharsets.UTF_8).replace("<body>", "<body data-v=\"" + version() + "\">"));
            case "/game/game.html":
                String h = new String(file("game/game.html"), StandardCharsets.UTF_8);
                int end = h.lastIndexOf("</body>");
                return new Reply(200, "text/html", end < 0 ? h + KEEP : h.substring(0, end) + KEEP + h.substring(end));
            case "/game/startup-db.json":
            case "/startup-db.json": // 저장 폴더에 새 DB를 넣어 두면 프로그램에 든 것 대신 읽는다
                return new Reply(200, "application/json", dbFile != null && Files.exists(dbFile) ? Files.readAllBytes(dbFile) : file("startup-db.json"));
            case "/api/update": return new Reply(200, "application/json", "{\"version\":" + q(version()) + ",\"state\":" + q(updateState) + "}");
            case "/api/roster": return new Reply(200, "application/json", rosterJson());
            default:
        }
        if (path.startsWith("/photo/")) return photo(path.substring(7));
        // 그 밖의 화면 파일. 업데이트로 새 파일이 늘어도 본체를 고치지 않게 확장자로 처리한다
        String type = path.matches("(/[A-Za-z0-9_-]+)+\\.[a-z0-9]+") ? TYPES.get(path.substring(path.lastIndexOf('.') + 1)) : null;
        byte[] b = type == null ? null : file(path.substring(1));
        return b == null ? null : new Reply(200, type, b);
    }

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        String[] t = {"html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "png", "image/png", "jpg", "image/jpeg",
            "webp", "image/webp", "svg", "image/svg+xml", "woff2", "font/woff2", "mp3", "audio/mpeg", "ogg", "audio/ogg", "glb", "model/gltf-binary"};
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private byte[] file(String name) throws IOException {
        Map<String, byte[]> m = live;
        if (m != null) return m.get(name);
        try (InputStream in = Core.class.getResourceAsStream("/web/" + name)) { return in == null ? null : bytes(in); }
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
