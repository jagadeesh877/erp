
function formatDobPassword(dob) {
    if (!dob) return 'student';
    let d = null;
    if (typeof dob === 'string' && dob.includes('/')) {
        const parts = dob.trim().split('/');
        if (parts.length === 3) {
            const day = parseInt(parts[0]);
            const month = parseInt(parts[1]) - 1;
            const year = parseInt(parts[2]);
            if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                d = new Date(year, month, day);
            }
        }
    }
    if (!d || isNaN(d.getTime())) {
        d = new Date(dob);
    }
    if (!d || isNaN(d.getTime())) return 'student';
    const day   = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year  = d.getFullYear();
    return `${day}${month}${year}`;
}

const testCases = [
    { input: "12/03/2006", expected: "12032006" },
    { input: "30/04/2006", expected: "30042006" },
    { input: "2006-03-12", expected: "12032006" },
    { input: new Date(2006, 2, 12), expected: "12032006" },
    { input: null, expected: "student" },
    { input: "invalid", expected: "student" }
];

testCases.forEach(tc => {
    const result = formatDobPassword(tc.input);
    console.log(`Input: ${tc.input} | Expected: ${tc.expected} | Result: ${result} | ${result === tc.expected ? "PASS" : "FAIL"}`);
});
