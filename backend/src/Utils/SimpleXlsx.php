<?php

namespace App\Utils;

use ZipArchive;
use SimpleXMLElement;
use Exception;

class SimpleXlsx {

    /**
     * Create an .xlsx spreadsheet file.
     */
    public static function createXlsx(string $filePath, array $headers, array $rows, string $sheetName = 'Data Pekerja'): bool {
        $zip = new ZipArchive();
        if ($zip->open($filePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            return false;
        }

        // 1. [Content_Types].xml
        $contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . '</Types>';
        $zip->addFromString('[Content_Types].xml', $contentTypes);

        // 2. _rels/.rels
        $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>';
        $zip->addFromString('_rels/.rels', $rels);

        // 3. xl/_rels/workbook.xml.rels
        $wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            . '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            . '</Relationships>';
        $zip->addFromString('xl/_rels/workbook.xml.rels', $wbRels);

        // 4. xl/workbook.xml
        $escapedSheetName = htmlspecialchars($sheetName, ENT_XML1, 'UTF-8');
        $workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . '<sheets>'
            . '<sheet name="' . $escapedSheetName . '" sheetId="1" r:id="rId1"/>'
            . '</sheets>'
            . '</workbook>';
        $zip->addFromString('xl/workbook.xml', $workbook);

        // 5. xl/styles.xml
        // Style 0: Default
        // Style 1: Header (Bold white text on dark teal fill #0F766E)
        // Style 2: Data row with border
        $styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<fonts count="2">'
            . '<font><sz val="10"/><name val="Segoe UI"/></font>'
            . '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>'
            . '</fonts>'
            . '<fills count="3">'
            . '<fill><patternFill patternType="none"/></fill>'
            . '<fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>' // Dark Teal
            . '</fills>'
            . '<borders count="2">'
            . '<border><left/><right/><top/><bottom/></border>'
            . '<border>'
            . '<left style="thin"><color rgb="FFD1D5DB"/></left>'
            . '<right style="thin"><color rgb="FFD1D5DB"/></right>'
            . '<top style="thin"><color rgb="FFD1D5DB"/></top>'
            . '<bottom style="thin"><color rgb="FFD1D5DB"/></bottom>'
            . '</border>'
            . '</borders>'
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="3">'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            . '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'
            . '</cellXfs>'
            . '</styleSheet>';
        $zip->addFromString('xl/styles.xml', $styles);

        // 6. xl/worksheets/sheet1.xml
        $sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>'
            . '<sheetFormatPr defaultRowHeight="20"/>';

        // Column widths
        $sheetXml .= '<cols>';
        $colWidths = [
            1 => 24, // Nama Pekerja
            2 => 10, // Umur
            3 => 20, // Asal
            4 => 26, // Tipe Karyawan
            5 => 28, // Nama Vendor
            6 => 20, // Jenis Pekerjaan
            7 => 24, // Nama Pekerjaan
            8 => 32, // Deskripsi Pekerjaan
            9 => 22, // Area Kerja
            10 => 20 // Nama Safety
        ];
        foreach ($colWidths as $cIdx => $w) {
            $sheetXml .= '<col min="' . $cIdx . '" max="' . $cIdx . '" width="' . $w . '" customWidth="1"/>';
        }
        $sheetXml .= '</cols>';

        $sheetXml .= '<sheetData>';

        $colLetter = function(int $colIndex): string {
            $letter = '';
            while ($colIndex >= 0) {
                $letter = chr($colIndex % 26 + 65) . $letter;
                $colIndex = intval($colIndex / 26) - 1;
            }
            return $letter;
        };

        // Header row (row 1, style 1)
        $sheetXml .= '<row r="1" ht="28" customHeight="1">';
        foreach ($headers as $colIdx => $h) {
            $cellRef = $colLetter($colIdx) . '1';
            $escaped = htmlspecialchars($h, ENT_XML1, 'UTF-8');
            $sheetXml .= '<c r="' . $cellRef . '" t="inlineStr" s="1"><is><t>' . $escaped . '</t></is></c>';
        }
        $sheetXml .= '</row>';

        // Data rows (start row 2, style 2)
        foreach ($rows as $rowIdx => $row) {
            $rowNum = $rowIdx + 2;
            $sheetXml .= '<row r="' . $rowNum . '" ht="22" customHeight="1">';
            foreach ($row as $colIdx => $val) {
                $cellRef = $colLetter($colIdx) . $rowNum;
                $valStr = (string)$val;
                if ($valStr !== '' && is_numeric($val) && !str_starts_with($valStr, '0')) {
                    $sheetXml .= '<c r="' . $cellRef . '" s="2"><v>' . $val . '</v></c>';
                } else {
                    $escaped = htmlspecialchars($valStr, ENT_XML1, 'UTF-8');
                    $sheetXml .= '<c r="' . $cellRef . '" t="inlineStr" s="2"><is><t>' . $escaped . '</t></is></c>';
                }
            }
            $sheetXml .= '</row>';
        }

        $sheetXml .= '</sheetData></worksheet>';
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);

        $zip->close();
        return true;
    }

    /**
     * Generate template XLSX directly as binary string.
     */
    public static function createTemplateBinary(array $headers, array $sampleRows): string {
        $tempFile = tempnam(sys_get_temp_dir(), 'ftw_tpl_') . '.xlsx';
        self::createXlsx($tempFile, $headers, $sampleRows, 'Template Pekerja');
        $content = file_get_contents($tempFile);
        @unlink($tempFile);
        return $content ?: '';
    }

    /**
     * Parse spreadsheet file (auto-detects .xlsx or .csv).
     */
    public static function parseSpreadsheet(string $filePath, string $originalName = ''): array {
        $ext = strtolower(pathinfo($originalName ?: $filePath, PATHINFO_EXTENSION));

        if ($ext === 'csv' || $ext === 'txt') {
            return self::parseCsv($filePath);
        }

        try {
            return self::parseXlsx($filePath);
        } catch (\Throwable $e) {
            // Fallback to CSV if user uploaded a renamed CSV file
            return self::parseCsv($filePath);
        }
    }

    /**
     * Parse native .xlsx file into 2D array of strings.
     */
    public static function parseXlsx(string $filePath): array {
        $zip = new ZipArchive();
        if ($zip->open($filePath) !== true) {
            throw new Exception("File bukan format Excel (.xlsx) yang valid atau rusak.");
        }

        // 1. Shared Strings
        $sharedStrings = [];
        $ssContent = $zip->getFromName('xl/sharedStrings.xml');
        if ($ssContent !== false) {
            $xml = @simplexml_load_string($ssContent);
            if ($xml && isset($xml->si)) {
                foreach ($xml->si as $si) {
                    if (isset($si->t)) {
                        $sharedStrings[] = (string)$si->t;
                    } elseif (isset($si->r)) {
                        $txt = '';
                        foreach ($si->r as $r) {
                            $txt .= (string)$r->t;
                        }
                        $sharedStrings[] = $txt;
                    } else {
                        $sharedStrings[] = '';
                    }
                }
            }
        }

        // 2. Find primary worksheet
        $sheetContent = $zip->getFromName('xl/worksheets/sheet1.xml');
        if ($sheetContent === false) {
            // Check any sheet in xl/worksheets/
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $stat = $zip->statIndex($i);
                if (preg_match('#xl/worksheets/sheet\d+\.xml#', $stat['name'])) {
                    $sheetContent = $zip->getFromIndex($i);
                    break;
                }
            }
        }

        if ($sheetContent === false) {
            $zip->close();
            throw new Exception("Lembar kerja (Sheet) tidak ditemukan dalam file Excel.");
        }

        $xml = @simplexml_load_string($sheetContent);
        if (!$xml) {
            $zip->close();
            throw new Exception("Gagal membaca struktur XML sheet Excel.");
        }

        $colIndexFromRef = function(string $cellRef): int {
            preg_match('/^([A-Z]+)(\d+)$/', strtoupper($cellRef), $m);
            if (!$m) return 0;
            $letters = $m[1];
            $col = 0;
            for ($i = 0; $i < strlen($letters); $i++) {
                $col = $col * 26 + (ord($letters[$i]) - ord('A') + 1);
            }
            return $col - 1;
        };

        $rows = [];
        if (isset($xml->sheetData->row)) {
            foreach ($xml->sheetData->row as $r) {
                $rowArr = [];
                $maxCol = 0;
                foreach ($r->c as $c) {
                    $ref = (string)$c['r'];
                    $colIdx = $colIndexFromRef($ref);
                    $type = (string)$c['t'];
                    $val = '';

                    if ($type === 's') { // shared string
                        $idx = (int)$c->v;
                        $val = $sharedStrings[$idx] ?? '';
                    } elseif ($type === 'inlineStr' && isset($c->is->t)) {
                        $val = (string)$c->is->t;
                    } else {
                        $val = (string)($c->v ?? '');
                    }

                    $rowArr[$colIdx] = trim($val);
                    if ($colIdx > $maxCol) $maxCol = $colIdx;
                }

                // Fill all gaps in columns
                $normalizedRow = [];
                for ($i = 0; $i <= $maxCol; $i++) {
                    $normalizedRow[$i] = $rowArr[$i] ?? '';
                }

                // Check if row has any non-empty data
                $hasData = false;
                foreach ($normalizedRow as $cVal) {
                    if ($cVal !== '') {
                        $hasData = true;
                        break;
                    }
                }

                if ($hasData) {
                    $rows[] = $normalizedRow;
                }
            }
        }

        $zip->close();
        return $rows;
    }

    /**
     * Parse CSV file with auto delimiter detection.
     */
    public static function parseCsv(string $filePath): array {
        $rows = [];
        $handle = fopen($filePath, 'r');
        if (!$handle) {
            throw new Exception("Gagal membuka file CSV.");
        }

        // Detect delimiter
        $firstLine = fgets($handle);
        rewind($handle);

        $delimiter = ',';
        if ($firstLine !== false) {
            $commaCount = substr_count($firstLine, ',');
            $semicolonCount = substr_count($firstLine, ';');
            $tabCount = substr_count($firstLine, "\t");
            if ($semicolonCount > $commaCount && $semicolonCount > $tabCount) {
                $delimiter = ';';
            } elseif ($tabCount > $commaCount && $tabCount > $semicolonCount) {
                $delimiter = "\t";
            }
        }

        while (($data = fgetcsv($handle, 4096, $delimiter)) !== false) {
            $trimmed = array_map('trim', $data);
            $hasData = false;
            foreach ($trimmed as $v) {
                if ($v !== '') {
                    $hasData = true;
                    break;
                }
            }
            if ($hasData) {
                $rows[] = $trimmed;
            }
        }
        fclose($handle);

        return $rows;
    }
}
