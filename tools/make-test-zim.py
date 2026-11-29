#!/usr/bin/env python3
"""Build a tiny deterministic ZIM for tools/test-worker.js.  Usage: make-test-zim.py <out.zim>
Requires: pip install libzim"""
import sys
from libzim.writer import Creator, Item, StringProvider, Hint, Compression


class It(Item):
    def __init__(s, path, title, mime, content, front=True):
        super().__init__()
        s.p, s.t, s.m, s.c, s.f = path, title, mime, content, front

    def get_path(s): return s.p
    def get_title(s): return s.t
    def get_mimetype(s): return s.m
    def get_contentprovider(s): return StringProvider(s.c)
    def get_hints(s): return {Hint.FRONT_ARTICLE: s.f}


out = sys.argv[1]
# uncompressed clusters, so the raw-metadata reader (_nm) can be exercised
with Creator(out).config_compression(Compression.none).config_indexing(True, "he") as c:
    c.set_mainpath("Home")
    for k, v in (("Title", "test"), ("Language", "heb"), ("Name", "testzim"), ("Description", "d"),
                 ("Creator", "x"), ("Publisher", "x"), ("Date", "2026-01-01")):
        c.add_metadata(k, v)
    c.add_item(It("Home", "בית", "text/html",
                  "<html><head><title>בית</title></head><body><h1>שלום עולם</h1><p>שלום דבר חכמה</p></body></html>"))
    for i in range(30):
        c.add_item(It("P%d" % i, "דף %d" % i, "text/html",
                      "<html><head><title>דף %d</title></head><body><p>שלום דבר %d</p></body></html>" % (i, i)))
    c.add_item(It("s.css", "s", "text/css", "body{color:red}", False))
    c.add_item(It("i.png", "i", "image/png", "x" * 100000, False))
    c.add_redirection("R", "redir", "Home", {Hint.FRONT_ARTICLE: False})
print("ok")
