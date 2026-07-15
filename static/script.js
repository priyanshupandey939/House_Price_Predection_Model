document.addEventListener('DOMContentLoaded', () => {
    // --- STATE VARIABLES ---
    let locations = [];
    let activeAutocompleteIndex = -1;

    // --- DOM ELEMENTS ---
    const form = document.getElementById('prediction-form');
    const locationInput = document.getElementById('location-input');
    const clearLocationBtn = document.getElementById('clear-location');
    const autocompleteList = document.getElementById('autocomplete-list');
    
    const sqftInput = document.getElementById('sqft-input');
    const bhkInput = document.getElementById('bhk-input');
    const bathInput = document.getElementById('bath-input');
    
    const bhkControl = document.getElementById('bhk-control');
    const bathControl = document.getElementById('bath-control');
    
    const predictorCard = document.getElementById('predictor-card');
    const resultCard = document.getElementById('result-card');
    const loaderOverlay = document.getElementById('loader-overlay');
    
    const priceOutput = document.getElementById('price-output');
    const denominationOutput = document.getElementById('denomination-output');
    
    const summaryLocation = document.getElementById('summary-location');
    const summaryConfig = document.getElementById('summary-config');
    const summaryRate = document.getElementById('summary-rate');
    
    const resetBtn = document.getElementById('reset-btn');
    
    const errorToast = document.getElementById('error-toast');
    const errorMessage = document.getElementById('error-message');
    const closeToastBtn = document.getElementById('close-toast');

    // --- INITIALIZATION: FETCH LOCATIONS ---
    async function fetchLocations() {
        try {
            const response = await fetch('/api/locations');
            if (!response.ok) throw new Error('Failed to fetch locations list.');
            locations = await response.json();
        } catch (error) {
            console.error('Error fetching locations:', error);
            showToast('Unable to load locations list from server. Real-time autocomplete may not be available.');
        }
    }
    
    fetchLocations();

    // --- SEGMENTED CONTROLS LOGIC ---
    function setupSegmentedControl(controlElement, hiddenInput) {
        const buttons = controlElement.querySelectorAll('.segment-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                buttons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                hiddenInput.value = btn.getAttribute('data-value');
            });
        });
    }

    setupSegmentedControl(bhkControl, bhkInput);
    setupSegmentedControl(bathControl, bathInput);

    // --- AUTOCOMPLETE LOGIC ---
    locationInput.addEventListener('input', function() {
        const query = this.value;
        closeAllLists();
        
        if (!query) {
            clearLocationBtn.style.display = 'none';
            return;
        }
        
        clearLocationBtn.style.display = 'block';
        activeAutocompleteIndex = -1;

        // Filter locations: matches start of word first, then general contains
        const queryLower = query.toLowerCase().trim();
        const filtered = locations.filter(loc => {
            const locClean = loc.toLowerCase().trim();
            return locClean.includes(queryLower);
        });

        // Sort results: place starting matches first
        filtered.sort((a, b) => {
            const aClean = a.toLowerCase().trim();
            const bClean = b.toLowerCase().trim();
            const aStarts = aClean.startsWith(queryLower);
            const bStarts = bClean.startsWith(queryLower);
            if (aStarts && !bStarts) return -1;
            if (!aStarts && bStarts) return 1;
            return aClean.localeCompare(bClean);
        });

        // Limit results to 12 items for performance and UI layout
        const maxResults = filtered.slice(0, 12);

        if (maxResults.length === 0) {
            const noMatchDiv = document.createElement('div');
            noMatchDiv.innerHTML = '<span style="color: var(--text-muted); font-style: italic;">No matching locations found</span>';
            noMatchDiv.style.pointerEvents = 'none';
            autocompleteList.appendChild(noMatchDiv);
            autocompleteList.classList.remove('hidden');
            return;
        }

        maxResults.forEach(item => {
            const div = document.createElement('div');
            // Bold matching chars
            const idx = item.toLowerCase().indexOf(queryLower);
            let displayHTML = item;
            if (idx !== -1) {
                displayHTML = item.substring(0, idx) + 
                              '<strong>' + item.substring(idx, idx + queryLower.length) + '</strong>' + 
                              item.substring(idx + queryLower.length);
            }
            
            div.innerHTML = displayHTML;
            div.addEventListener('click', () => {
                locationInput.value = item;
                closeAllLists();
            });
            autocompleteList.appendChild(div);
        });

        autocompleteList.classList.remove('hidden');
    });

    // Keyboard navigation in autocomplete list
    locationInput.addEventListener('keydown', function(e) {
        let items = autocompleteList.querySelectorAll('div');
        if (!items || items.length === 0) return;

        if (e.keyCode === 40) { // Arrow Down
            activeAutocompleteIndex++;
            addActive(items);
            scrollIntoViewIfNeeded(items[activeAutocompleteIndex]);
        } else if (e.keyCode === 38) { // Arrow Up
            activeAutocompleteIndex--;
            addActive(items);
            scrollIntoViewIfNeeded(items[activeAutocompleteIndex]);
        } else if (e.keyCode === 13) { // Enter key
            e.preventDefault();
            if (activeAutocompleteIndex > -1 && items[activeAutocompleteIndex]) {
                items[activeAutocompleteIndex].click();
            }
        }
    });

    function addActive(items) {
        if (!items) return false;
        removeActive(items);
        if (activeAutocompleteIndex >= items.length) activeAutocompleteIndex = 0;
        if (activeAutocompleteIndex < 0) activeAutocompleteIndex = items.length - 1;
        items[activeAutocompleteIndex].classList.add('autocomplete-active');
    }

    function removeActive(items) {
        items.forEach(item => item.classList.remove('autocomplete-active'));
    }

    function scrollIntoViewIfNeeded(element) {
        if (!element) return;
        element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function closeAllLists() {
        autocompleteList.innerHTML = '';
        autocompleteList.classList.add('hidden');
        activeAutocompleteIndex = -1;
    }

    // Clear location input
    clearLocationBtn.addEventListener('click', () => {
        locationInput.value = '';
        clearLocationBtn.style.display = 'none';
        closeAllLists();
        locationInput.focus();
    });

    // Close autocomplete when clicking elsewhere
    document.addEventListener('click', (e) => {
        if (e.target !== locationInput && e.target !== autocompleteList) {
            closeAllLists();
        }
    });

    // --- TOAST ERROR UTILITY ---
    function showToast(message) {
        errorMessage.innerText = message;
        errorToast.classList.remove('hidden');
        
        // Auto-dismiss after 6 seconds
        setTimeout(() => {
            errorToast.classList.add('hidden');
        }, 6000);
    }

    closeToastBtn.addEventListener('click', () => {
        errorToast.classList.add('hidden');
    });

    // --- FORM SUBMIT LOGIC ---
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        let locationVal = locationInput.value.trim();
        const sqftVal = parseFloat(sqftInput.value);
        const bhkVal = parseInt(bhkInput.value);
        const bathVal = parseInt(bathInput.value);

        // Validation 1: Check location is valid from list (if list loaded)
        if (locations.length > 0) {
            // A. Try exact match (case-insensitive, trimmed)
            let matchedLocation = locations.find(loc => loc.toLowerCase().trim() === locationVal.toLowerCase().trim());
            
            // B. If no exact match, try normalized match (remove spaces, commas, special characters)
            if (!matchedLocation) {
                const normVal = locationVal.toLowerCase().replace(/[^a-z0-9]/g, '');
                matchedLocation = locations.find(loc => loc.toLowerCase().replace(/[^a-z0-9]/g, '') === normVal);
            }

            if (!matchedLocation) {
                showToast(`Location "${locationVal}" is not in our training database. Please pick a location from the search recommendations.`);
                return;
            }
            
            // Auto-correct the input value to the exact training set string
            locationVal = matchedLocation;
            locationInput.value = matchedLocation;
        }

        // Validation 2: Sqft bounds check
        if (isNaN(sqftVal) || sqftVal < 100) {
            showToast('Please enter a valid area of at least 100 sqft.');
            return;
        }

        // Show Loader
        loaderOverlay.classList.remove('hidden');
        errorToast.classList.add('hidden');

        try {
            const response = await fetch('/api/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    total_sqft: sqftVal,
                    bath: bathVal,
                    bhk: bhkVal,
                    location: locationVal
                })
            });

            const result = await response.json();
            
            if (!response.ok || result.error) {
                throw new Error(result.error || 'Server error during calculation.');
            }

            // Successfully received prediction
            displayResult(result.predicted_price_lakhs, locationVal, sqftVal, bhkVal, bathVal);
            
        } catch (error) {
            console.error(error);
            showToast(error.message || 'An error occurred while communicating with the pricing engine.');
        } finally {
            loaderOverlay.classList.add('hidden');
        }
    });

    // --- FORMAT & DISPLAY RESULTS ---
    function displayResult(priceLakhs, location, sqft, bhk, bath) {
        let displayPrice = priceLakhs;
        let denomination = 'Lakhs';

        // Check if we should express it in Crores (1 Crore = 100 Lakhs)
        if (priceLakhs >= 100) {
            displayPrice = (priceLakhs / 100).toFixed(2);
            denomination = displayPrice === '1.00' ? 'Crore' : 'Crores';
        } else {
            displayPrice = priceLakhs.toFixed(2);
        }

        // Calculate rate per sqft: 1 Lakh = 100,000 Rupees
        const priceRupees = priceLakhs * 100000;
        const ratePerSqft = Math.round(priceRupees / sqft);

        // Update output text
        priceOutput.innerText = displayPrice;
        denominationOutput.innerText = denomination;
        
        summaryLocation.innerText = location;
        summaryLocation.title = location; // Tooltip for overflow
        summaryConfig.innerText = `${bhk} BHK, ${bath} Bath`;
        summaryRate.innerText = `₹ ${ratePerSqft.toLocaleString('en-IN')} / sqft`;

        // Switch panel displays
        predictorCard.classList.add('hidden');
        resultCard.classList.remove('hidden');
    }

    // --- RESET VIEW ---
    resetBtn.addEventListener('click', () => {
        resultCard.classList.add('hidden');
        predictorCard.classList.remove('hidden');
        form.reset();
        clearLocationBtn.style.display = 'none';
        locationInput.focus();
    });
});
