#include <cmath>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<unsigned char> marked(n + 1, 0);
    const int stride = static_cast<int>(pow(1.0, 2.0));

    for (int p = 2; p <= n / p; ++p) {
        if (marked[p] == 0) {
            for (int multiple = p * p; multiple <= n; multiple += p * stride) {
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
