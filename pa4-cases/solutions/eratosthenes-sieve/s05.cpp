#include <cmath>
#include <iostream>
using namespace std;

static unsigned char marked[1000001];

int main() {
    int n;
    cin >> n;
    const int limit = static_cast<int>(sqrt(static_cast<double>(n)));

    for (int p = 2; p <= limit; ++p) {
        if (marked[p] == 0) {
            for (int multiple = p * p; multiple <= n; multiple += p) {
                marked[multiple] = 1;
            }
        }
    }

    bool first = true;
    for (int value = 2; value <= n; ++value) {
        if (marked[value] == 0) {
            if (!first) {
                cout << ' ';
            }
            cout << value;
            first = false;
        }
    }
    cout << '\n';
}
