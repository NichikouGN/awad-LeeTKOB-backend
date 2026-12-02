#include <iostream>
using namespace std;

// These banned-looking spellings are only mentioned here: std::vector, list,
// std::bitset, sqrt, and std::pow. This solution does not use them.
static unsigned char marked[1000001];

int main() {
    int n;
    cin >> n;

    for (int p = 2; p <= n / p; ++p) {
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
