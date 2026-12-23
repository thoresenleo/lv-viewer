# SPDX-License-Identifier: MIT
"""Read a workbook with Python's own ZIP and XML readers and print it as JSON.

A second, independent reader for the files the viewer writes. If GDAL is
available (it ships with QGIS), its XLSX driver reads the file as well.
"""

import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def column(reference):
    number = 0
    for letter in re.match("[A-Z]+", reference).group():
        number = number * 26 + ord(letter) - 64
    return number - 1


def read(path):
    with zipfile.ZipFile(path) as archive:
        if archive.testzip() is not None:
            raise SystemExit("checksum error")
        parts = {name: ET.fromstring(archive.read(name)) for name in archive.namelist()}
    sheets = {}
    names = [s.get("name") for s in parts["xl/workbook.xml"].iter(NS + "sheet")]
    for number, name in enumerate(names, 1):
        rows = []
        for row in parts[f"xl/worksheets/sheet{number}.xml"].iter(NS + "row"):
            values = []
            for cell in row.findall(NS + "c"):
                values += [None] * (column(cell.get("r")) - len(values))
                if cell.get("t") == "inlineStr":
                    values.append("".join(cell.itertext()))
                else:
                    value = cell.find(NS + "v")
                    values.append(None if value is None else float(value.text))
            rows.append(values)
        sheets[name] = rows
    return {"parts": sorted(parts), "sheets": sheets}


def with_gdal(path):
    try:
        from osgeo import gdal
    except ImportError:
        return None
    gdal.UseExceptions()
    book = gdal.OpenEx(path, gdal.OF_VECTOR)
    return {book.GetLayer(i).GetName(): book.GetLayer(i).GetFeatureCount()
            for i in range(book.GetLayerCount())}


if __name__ == "__main__":
    result = read(sys.argv[1])
    result["gdal"] = with_gdal(sys.argv[1])
    json.dump(result, sys.stdout)
