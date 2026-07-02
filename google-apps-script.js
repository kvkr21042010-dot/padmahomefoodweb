/**
 * Padma Home Food - Google Apps Script Backend
 * 
 * Instructions to deploy:
 * 1. Go to Google Sheets and create a new sheet named "PadmaOrders".
 * 2. Add headers in Row 1: Date, Name, Phone, Pickup Time, Items, Total Price, Notes
 * 3. Click Extensions > Apps Script.
 * 4. Replace the code in Code.gs with this entire file.
 * 5. Click Deploy > New deployment.
 * 6. Select "Web app".
 * 7. Set "Execute as" to "Me".
 * 8. Set "Who has access" to "Anyone".
 * 9. Click Deploy.
 * 10. Copy the Web App URL and paste it into script.js (APPS_SCRIPT_URL).
 */

function doPost(e) {
  try {
    // Open the active spreadsheet and the first sheet
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    // Parse the incoming JSON payload from the website
    const data = JSON.parse(e.postData.contents);
    
    // Prepare the row data
    const row = [
      new Date(),           // Current Timestamp
      data.name,            // Customer Name
      data.phone,           // Phone Number
      data.pickupTime,      // Pickup Time
      data.items,           // Formatted String of Items
      data.total,           // Total Order Price
      data.notes            // Special Instructions
    ];
    
    // Append the data to the next available row
    sheet.appendRow(row);
    
    // Return a success response
    return ContentService
      .createTextOutput(JSON.stringify({ "status": "success", "message": "Order saved successfully" }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    // Return an error response if something fails
    return ContentService
      .createTextOutput(JSON.stringify({ "status": "error", "message": error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Handle GET requests (useful for verifying the URL is active)
function doGet(e) {
  return ContentService.createTextOutput("Padma Home Food API is active.");
}
