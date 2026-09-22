<?php

namespace App\Utils;

use ZipArchive;
use SimpleXMLElement;
use Exception;

class SimpleXlsx {

    /**
     * Create an .xlsx spreadsheet file.
     *
     * @param string      $filePath   Output file path.
     * @param array       $headers    Column header labels.
     * @param array       $rows       Data rows (each an array aligned to $headers).
     * @param string      $sheetName  Worksheet name.
     * @param array|null  $colWidths  Optional 1-based column index => width map.
     *                                Columns without an explicit width fall back to
     *                                an estimate based on the header label length.
     */
    public static function createXlsx(string $filePath, array $headers, array $rows, string $sheetName = 'Data Pekerja', ?array $colWidths = null): bool {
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
        // Ditulis streaming ke file sementara agar tidak menahan seluruh XML
        // sheet di memori (penting untuk export ribuan baris).
        $sheetTmp = tempnam(sys_get_temp_dir(), 'ftw_sheet_');
        $fh = fopen($sheetTmp, 'wb');
        if ($fh === false) {
            $zip->close();
            return false;
        }

        fwrite($fh, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>'
            . '<sheetFormatPr defaultRowHeight="20"/>');

        // Column widths
        $defaultWidths = [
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
        $widths = $colWidths !== null ? $colWidths : $defaultWidths;
        $totalCols = max(count($headers), count($defaultWidths));
        fwrite($fh, '<cols>');
        for ($cIdx = 1; $cIdx <= $totalCols; $cIdx++) {
            if (!isset($widths[$cIdx])) {
                $label = isset($headers[$cIdx - 1]) ? (string)$headers[$cIdx - 1] : '';
                $widths[$cIdx] = max(10, min(40, (int)ceil(mb_strlen($label) * 1.6) + 4));
            }
            fwrite($fh, '<col min="' . $cIdx . '" max="' . $cIdx . '" width="' . $widths[$cIdx] . '" customWidth="1"/>');
        }
        fwrite($fh, '</cols>');

        fwrite($fh, '<sheetData>');

        $colLetter = function(int $colIndex): string {
            $letter = '';
            while ($colIndex >= 0) {
                $letter = chr($colIndex % 26 + 65) . $letter;
                $colIndex = intval($colIndex / 26) - 1;
            }
            return $letter;
        };

        // Header row (row 1, style 1)
        fwrite($fh, '<row r="1" ht="28" customHeight="1">');
        foreach ($headers as $colIdx => $h) {
            $cellRef = $colLetter($colIdx) . '1';
            $escaped = htmlspecialchars($h, ENT_XML1, 'UTF-8');
            fwrite($fh, '<c r="' . $cellRef . '" t="inlineStr" s="1"><is><t>' . $escaped . '</t></is></c>');
        }
        fwrite($fh, '</row>');

        // Data rows (start row 2, style 2), ditulis per baris.
        foreach ($rows as $rowIdx => $row) {
            $rowNum = $rowIdx + 2;
            $buf = '<row r="' . $rowNum . '" ht="22" customHeight="1">';
            foreach ($row as $colIdx => $val) {
                $cellRef = $colLetter($colIdx) . $rowNum;
                $valStr = (string)$val;
                if ($valStr !== '' && is_numeric($val) && !str_starts_with($valStr, '0')) {
                    $buf .= '<c r="' . $cellRef . '" s="2"><v>' . $val . '</v></c>';
                } else {
                    $escaped = htmlspecialchars($valStr, ENT_XML1, 'UTF-8');
                    $buf .= '<c r="' . $cellRef . '" t="inlineStr" s="2"><is><t>' . $escaped . '</t></is></c>';
                }
            }
            $buf .= '</row>';
            fwrite($fh, $buf);
        }

        fwrite($fh, '</sheetData></worksheet>');
        fclose($fh);

        // ZipArchive membaca dari disk, jadi XML tidak pernah ditahan penuh di memori.
        if (!$zip->addFile($sheetTmp, 'xl/worksheets/sheet1.xml')) {
            @unlink($sheetTmp);
            $zip->close();
            return false;
        }

        $zip->close();
        @unlink($sheetTmp);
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
     * Build a template workbook (.xlsx) with Excel data-validation dropdowns.
     *
     * The returned workbook has a "Daftar" (hidden) sheet containing the option
     * lists, and the main sheet has dropdowns wired to those lists for the
     * given columns. Dropdown lists are exposed as workbook defined names for
     * maximum compatibility with Excel/LibreOffice/Google Sheets.
     *
     * @param string $filePath      Output file path.
     * @param array  $headers       Header labels for the main sheet.
     * @param array  $columnOptions Map of 0-based column index => array of option strings.
     * @param int    $dataRows      How many blank data rows (with dropdowns) below the header.
     */
    public static function createImportTemplate(
        string $filePath,
        array $headers,
        array $columnOptions,
        int $dataRows = 500
    ): bool {
        $zip = new ZipArchive();
        if ($zip->open($filePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            return false;
        }

        $colLetter = function (int $colIndex): string {
            $letter = '';
            while ($colIndex >= 0) {
                $letter = chr($colIndex % 26 + 65) . $letter;
                $colIndex = intval($colIndex / 26) - 1;
            }
            return $letter;
        };

        // ── Pre-compute the "Daftar" (hidden) list-sheet layout ──────────────
        // Each dropdown list occupies its own column on the Daftar sheet
        // (A = first list, B = second, ...). Names are built so Excel data
        // validation can reference them across sheets reliably.
        $nameMap = [];     // data col index => defined name
        $listCounts = [];  // data col index => number of options
        $definedNamesXml = '';
        $listIndex = 0;

        // Group options by column: [columnLetter => [opt1, opt2, ...]]
        $columns = [];
        $maxListRows = 0;

        foreach ($columnOptions as $colIdx => $opts) {
            $listLetter = $colLetter($listIndex);
            $optsArr = is_array($opts) ? array_values($opts) : [];
            $listCount = count($optsArr);
            $listCounts[$colIdx] = $listCount;

            $name = 'Daftar_' . str_replace(' ', '_', $colLetter($colIdx));
            $nameMap[$colIdx] = $name;

            if ($listCount > 0) {
                $range = "'Daftar'!\$" . $listLetter . '$1:$' . $listLetter . '$' . $listCount;
                $definedNamesXml .= '<definedName name="' . $name . '">' . $range . '</definedName>';
                $columns[$listLetter] = $optsArr;
                if ($listCount > $maxListRows) {
                    $maxListRows = $listCount;
                }
            }
            $listIndex++;
        }

        // OpenXML requires rows to be in strictly ascending order and unique.
        // Therefore, we iterate row-by-row (1 .. $maxListRows) rather than column-by-column.
        $listSheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
            . '<sheetData>';

        for ($r = 1; $r <= $maxListRows; $r++) {
            $rowXml = '<row r="' . $r . '">';
            foreach ($columns as $listLetter => $items) {
                $itemIndex = $r - 1;
                if (isset($items[$itemIndex])) {
                    $cellRef = $listLetter . $r;
                    $escaped = htmlspecialchars((string)$items[$itemIndex], ENT_XML1, 'UTF-8');
                    $rowXml .= '<c r="' . $cellRef . '" t="inlineStr"><is><t>' . $escaped . '</t></is></c>';
                }
            }
            $rowXml .= '</row>';
            $listSheetXml .= $rowXml;
        }

        $listSheetXml .= '</sheetData></worksheet>';

        // 1. [Content_Types].xml (sheet1 + sheet2)
        $contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            . '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . '</Types>';
        $zip->addFromString('[Content_Types].xml', $contentTypes);

        // 2. _rels/.rels
        $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>';
        $zip->addFromString('_rels/.rels', $rels);

        // 3. xl/_rels/workbook.xml.rels (sheet1, sheet2, styles)
        $wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            . '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
            . '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            . '</Relationships>';
        $zip->addFromString('xl/_rels/workbook.xml.rels', $wbRels);

        // 4. xl/workbook.xml — sheet2 ("Daftar") hidden + defined names
        $workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . '<sheets>'
            . '<sheet name="Template Pekerja" sheetId="1" r:id="rId1"/>'
            . '<sheet name="Daftar" sheetId="2" state="hidden" r:id="rId2"/>'
            . '</sheets>';
        if ($definedNamesXml !== '') {
            $workbook .= '<definedNames>' . $definedNamesXml . '</definedNames>';
        }
        $workbook .= '</workbook>';
        $zip->addFromString('xl/workbook.xml', $workbook);

        // 5. xl/styles.xml (same as createXlsx)
        $styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<fonts count="2">'
            . '<font><sz val="10"/><name val="Segoe UI"/></font>'
            . '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>'
            . '</fonts>'
            . '<fills count="3">'
            . '<fill><patternFill patternType="none"/></fill>'
            . '<fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>'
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

        // 6. Sheet2 = "Daftar" (hidden) list values
        $zip->addFromString('xl/worksheets/sheet2.xml', $listSheetXml);

        // 7. Sheet1 = main template sheet with dropdowns
        $maxCol = count($headers);
        $colWidths = [
            1 => 24, 2 => 10, 3 => 20, 4 => 26, 5 => 28, 6 => 20,
            7 => 24, 8 => 32, 9 => 22, 10 => 20,
        ];
        $colsXml = '';
        for ($c = 1; $c <= $maxCol; $c++) {
            $w = $colWidths[$c] ?? 20;
            $colsXml .= '<col min="' . $c . '" max="' . $c . '" width="' . $w . '" customWidth="1"/>';
        }

        $mainSheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>'
            . '<sheetFormatPr defaultRowHeight="20"/>'
            . '<cols>' . $colsXml . '</cols>'
            . '<sheetData>';

        // Header row (row 1, style 1)
        $mainSheet .= '<row r="1" ht="28" customHeight="1">';
        foreach ($headers as $colIdx => $h) {
            $cellRef = $colLetter($colIdx) . '1';
            $escaped = htmlspecialchars($h, ENT_XML1, 'UTF-8');
            $mainSheet .= '<c r="' . $cellRef . '" t="inlineStr" s="1"><is><t>' . $escaped . '</t></is></c>';
        }
        $mainSheet .= '</row>';

        // Blank data rows (row 2 .. dataRows+1), style 2 borders
        for ($i = 0; $i < $dataRows; $i++) {
            $rowNum = $i + 2;
            $mainSheet .= '<row r="' . $rowNum . '" ht="22" customHeight="1">';
            for ($colIdx = 0; $colIdx < $maxCol; $colIdx++) {
                $cellRef = $colLetter($colIdx) . $rowNum;
                $mainSheet .= '<c r="' . $cellRef . '" s="2"/>';
            }
            $mainSheet .= '</row>';
        }
        $mainSheet .= '</sheetData>';

        // Data validations referencing defined names of the "Daftar" sheet
        $validationsXml = '';
        $validCount = 0;
        foreach ($columnOptions as $colIdx => $opts) {
            $name = $nameMap[$colIdx] ?? '';
            $listCount = $listCounts[$colIdx] ?? 0;
            if ($name === '' || $listCount < 1) {
                continue;
            }
            $letter = $colLetter($colIdx);
            $firstRow = 2;
            $lastRow = $dataRows + 1;
            $sqref = $letter . $firstRow . ':' . $letter . $lastRow;
            $validationsXml .= '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="' . $sqref . '">'
                . '<formula1>=' . $name . '</formula1>'
                . '</dataValidation>';
            $validCount++;
        }
        if ($validCount > 0) {
            $mainSheet .= '<dataValidations count="' . $validCount . '">' . $validationsXml . '</dataValidations>';
        }

        $mainSheet .= '</worksheet>';
        $zip->addFromString('xl/worksheets/sheet1.xml', $mainSheet);

        $zip->close();
        return true;
    }

    /**
     * Generate import template binary with dropdowns.
     *
     * @param array $headers       Header labels.
     * @param array $columnOptions Map of 0-based column index => option strings.
     */
    public static function createImportTemplateBinary(array $headers, array $columnOptions): string {
        $tempFile = tempnam(sys_get_temp_dir(), 'ftw_tpl_') . '.xlsx';
        self::createImportTemplate($tempFile, $headers, $columnOptions);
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

        // $escape diteruskan eksplisit: PHP 8.5+ mendeprekasi pemanggilan
        // fgetcsv() tanpa parameter ini, dan output deprecation-nya merusak
        // respons JSON import. Nilai "\\" menjaga perilaku lama.
        while (($data = fgetcsv($handle, 4096, $delimiter, '"', '\\')) !== false) {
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