#include <iostream>
using namespace std;

static bool prime[1000001];

int main() {
    int n;
    cin >> n;

    for (int i = 2; i <= n; ++i) {
        prime[i] = true;
    }
    for (int p = 2; p <= n / p; ++p) {
        if (prime[p]) {
            for (int multiple = p * p; multiple <= n; multiple += p) {
                prime[multiple] = false;
            }
        }
    }

    bool first = true;
    for (int i = 2; i <= n; ++i) {
        if (prime[i]) {
            if (!first) {
                cout << ' ';
            }
            cout << i;
            first = false;
        }
    }
    cout << '\n';
}
