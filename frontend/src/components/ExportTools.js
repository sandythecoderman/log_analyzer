import React, { useState } from 'react';
import { CSVLink } from 'react-csv';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import html2canvas from 'html2canvas';

export const ExportButton = ({ 
  data, 
  filename = 'log-analyzer-export', 
  type = 'csv',
  elementId = null,
  title = 'Log Analyzer Export',
  onExportStart = () => {},
  onExportComplete = () => {}
}) => {
  const [isExporting, setIsExporting] = useState(false);

  const exportToCSV = () => {
    // Format data for CSV export
    let csvData = [];
    
    if (Array.isArray(data)) {
      csvData = data.map(item => {
        // Flatten nested objects
        const flattenObject = (obj, prefix = '') => {
          let flattened = {};
          for (let key in obj) {
            if (obj[key] !== null && typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
              Object.assign(flattened, flattenObject(obj[key], prefix + key + '_'));
            } else {
              flattened[prefix + key] = obj[key];
            }
          }
          return flattened;
        };
        
        return flattenObject(item);
      });
    } else {
      csvData = [data];
    }

    return csvData;
  };

  const exportToPDF = async () => {
    setIsExporting(true);
    onExportStart();

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      
      // Add title
      pdf.setFontSize(18);
      pdf.setTextColor(40, 40, 40);
      pdf.text(title, 20, 20);
      
      // Add timestamp
      pdf.setFontSize(10);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Generated on: ${new Date().toLocaleString()}`, 20, 30);
      
      let yPosition = 40;

      if (elementId) {
        // Export specific element (like a chart or dashboard)
        const element = document.getElementById(elementId);
        if (element) {
          const canvas = await html2canvas(element, {
            scale: 2,
            useCORS: true,
            allowTaint: true
          });
          
          const imgData = canvas.toDataURL('image/png');
          const imgWidth = pageWidth - 40; // 20mm margin on each side
          const imgHeight = (canvas.height * imgWidth) / canvas.width;
          
          // Check if image fits on page
          if (yPosition + imgHeight > pageHeight - 20) {
            pdf.addPage();
            yPosition = 20;
          }
          
          pdf.addImage(imgData, 'PNG', 20, yPosition, imgWidth, imgHeight);
          yPosition += imgHeight + 10;
        }
      }

      if (Array.isArray(data) && data.length > 0) {
        // Add data table
        const tableColumns = Object.keys(data[0]).map(key => ({
          header: key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' '),
          dataKey: key
        }));

        // Prepare table data
        const tableRows = data.slice(0, 100).map(item => {
          const row = {};
          tableColumns.forEach(col => {
            let value = item[col.dataKey];
            if (value !== null && typeof value === 'object') {
              value = JSON.stringify(value);
            }
            if (typeof value === 'string' && value.length > 50) {
              value = value.substring(0, 50) + '...';
            }
            row[col.dataKey] = value || '';
          });
          return row;
        });

        pdf.autoTable({
          startY: yPosition,
          head: [tableColumns.map(col => col.header)],
          body: tableRows.map(row => tableColumns.map(col => row[col.dataKey])),
          styles: {
            fontSize: 8,
            cellPadding: 2,
          },
          headStyles: {
            fillColor: [102, 126, 234],
            textColor: 255,
            fontStyle: 'bold'
          },
          alternateRowStyles: {
            fillColor: [245, 245, 245]
          },
          margin: { left: 20, right: 20 },
          didDrawPage: (data) => {
            // Add page number
            pdf.setFontSize(8);
            pdf.setTextColor(100);
            pdf.text(
              `Page ${data.pageNumber} of ${pdf.internal.getNumberOfPages()}`,
              pageWidth - 30,
              pageHeight - 10
            );
          }
        });

        if (data.length > 100) {
          pdf.setFontSize(10);
          pdf.setTextColor(200, 100, 100);
          pdf.text(`Note: Only first 100 records shown. Total records: ${data.length}`, 20, pdf.autoTable.previous.finalY + 10);
        }
      }

      // Save the PDF
      pdf.save(`${filename}.pdf`);
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setIsExporting(false);
      onExportComplete();
    }
  };

  const exportDashboardToPDF = async () => {
    setIsExporting(true);
    onExportStart();

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      
      // Add title
      pdf.setFontSize(20);
      pdf.setTextColor(40, 40, 40);
      pdf.text('Log Analyzer Dashboard Report', 20, 20);
      
      // Add timestamp
      pdf.setFontSize(12);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Generated on: ${new Date().toLocaleString()}`, 20, 30);
      
      let yPosition = 50;

      // Capture dashboard sections
      const sections = [
        { id: 'stats-grid', title: 'Statistics Overview' },
        { id: 'dashboard-charts', title: 'Charts and Visualizations' },
        { id: 'recent-errors', title: 'Recent Errors' }
      ];

      for (const section of sections) {
        const element = document.getElementById(section.id);
        if (element) {
          // Add section title
          pdf.setFontSize(14);
          pdf.setTextColor(40, 40, 40);
          pdf.text(section.title, 20, yPosition);
          yPosition += 10;

          const canvas = await html2canvas(element, {
            scale: 1.5,
            useCORS: true,
            allowTaint: true
          });
          
          const imgData = canvas.toDataURL('image/png');
          const imgWidth = pageWidth - 40;
          const imgHeight = (canvas.height * imgWidth) / canvas.width;
          
          // Check if image fits on page
          if (yPosition + imgHeight > 280) {
            pdf.addPage();
            yPosition = 20;
          }
          
          pdf.addImage(imgData, 'PNG', 20, yPosition, imgWidth, imgHeight);
          yPosition += imgHeight + 15;
        }
      }

      pdf.save(`${filename}-dashboard.pdf`);
      
    } catch (error) {
      console.error('Error generating dashboard PDF:', error);
      alert('Error generating dashboard PDF. Please try again.');
    } finally {
      setIsExporting(false);
      onExportComplete();
    }
  };

  if (type === 'csv') {
    const csvData = exportToCSV();
    return (
      <CSVLink
        data={csvData}
        filename={`${filename}.csv`}
        className="btn btn-secondary"
        style={{ textDecoration: 'none', marginRight: '0.5rem' }}
        onClick={() => {
          onExportStart();
          setTimeout(onExportComplete, 100);
        }}
      >
        📊 Export CSV
      </CSVLink>
    );
  }

  if (type === 'pdf') {
    return (
      <button
        className="btn btn-secondary"
        onClick={exportToPDF}
        disabled={isExporting}
        style={{ marginRight: '0.5rem' }}
      >
        {isExporting ? '⏳ Generating...' : '📄 Export PDF'}
      </button>
    );
  }

  if (type === 'dashboard-pdf') {
    return (
      <button
        className="btn btn-secondary"
        onClick={exportDashboardToPDF}
        disabled={isExporting}
        style={{ marginRight: '0.5rem' }}
      >
        {isExporting ? '⏳ Generating...' : '📋 Export Dashboard PDF'}
      </button>
    );
  }

  return null;
};

export const ExportToolbar = ({ 
  searchResults = [], 
  dashboardData = null,
  filename = 'log-analyzer-export',
  showDashboard = false 
}) => {
  const [exportStatus, setExportStatus] = useState('');

  const handleExportStart = () => {
    setExportStatus('Exporting...');
  };

  const handleExportComplete = () => {
    setExportStatus('Export completed!');
    setTimeout(() => setExportStatus(''), 3000);
  };

  return (
    <div style={{ 
      display: 'flex', 
      alignItems: 'center', 
      gap: '0.5rem',
      padding: '1rem',
      backgroundColor: '#f8f9fa',
      borderRadius: '6px',
      marginBottom: '1rem'
    }}>
      <span style={{ fontWeight: '500', marginRight: '1rem' }}>Export Options:</span>
      
      {searchResults.length > 0 && (
        <>
          <ExportButton
            data={searchResults}
            filename={`${filename}-search-results`}
            type="csv"
            onExportStart={handleExportStart}
            onExportComplete={handleExportComplete}
          />
          <ExportButton
            data={searchResults}
            filename={`${filename}-search-results`}
            type="pdf"
            title="Search Results Export"
            onExportStart={handleExportStart}
            onExportComplete={handleExportComplete}
          />
        </>
      )}

      {showDashboard && (
        <ExportButton
          data={dashboardData}
          filename={`${filename}-dashboard`}
          type="dashboard-pdf"
          title="Dashboard Export"
          onExportStart={handleExportStart}
          onExportComplete={handleExportComplete}
        />
      )}

      {exportStatus && (
        <span style={{ 
          color: exportStatus.includes('completed') ? '#28a745' : '#007bff',
          fontStyle: 'italic',
          marginLeft: '1rem'
        }}>
          {exportStatus}
        </span>
      )}
    </div>
  );
};

export default { ExportButton, ExportToolbar };